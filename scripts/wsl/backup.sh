#!/usr/bin/env bash
# Backup diário com o restic (agendado pelo agendar.sh). Sem pergunta: precisa da senha num arquivo só seu.
#   bash scripts/wsl/backup.sh             # faz o backup, limpa os antigos e confere
#   bash scripts/wsl/backup.sh --simular   # mostra o que faria
# Configuração em ~/.config/amtech/backup.env (modelo em infra/templates/backup.env.example):
#   RESTIC_REPOSITORY=/mnt/d/backup-restic
#   RESTIC_PASSWORD_FILE=$HOME/.config/amtech/restic.senha   (chmod 600; a mesma senha fica no KeePassXC)
#   BACKUP_PASTAS="$HOME/dev $HOME/AMtech $HOME/.config/amtech $HOME/financas"
set -euo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CONF="$HOME/.config/amtech/backup.env"
[[ -f "$CONF" ]] || { echo "Falta $CONF (copie infra/templates/backup.env.example)."; exit 1; }
# shellcheck source=/dev/null
source "$CONF"
export RESTIC_REPOSITORY RESTIC_PASSWORD_FILE
[[ -f "${RESTIC_PASSWORD_FILE:-}" ]] || { echo "Falta o arquivo de senha do restic."; exit 1; }
[[ "$(stat -c %a "$RESTIC_PASSWORD_FILE")" == "600" ]] || { echo "O arquivo de senha precisa de chmod 600."; exit 1; }
read -r -a PASTAS <<< "${BACKUP_PASTAS:?defina BACKUP_PASTAS}"
# O banco do núcleo (decisões, eventos, auditoria, passos feitos) fica fora das pastas acima: entra sempre,
# como cópia consistente (API de backup do SQLite), mesmo com o banco aberto pela fila ou pelo bot.
BANCO="${NUCLEO_DB:-$HOME/.local/share/nucleo/nucleo.db}"
COPIA="$(dirname "$BANCO")/copia-backup"
if [[ -f "$BANCO" ]]; then
  if [[ "${1:-}" != "--simular" ]]; then
    mkdir -p "$COPIA"
    python3 -c 'import sqlite3,sys; o=sqlite3.connect(sys.argv[1]); d=sqlite3.connect(sys.argv[2]); o.backup(d); d.close(); o.close()' "$BANCO" "$COPIA/nucleo.db"
  fi
fi
# Postgres da Central (ADR 0030): pg_dump do container na mesma pasta. Fora do ar, avisa e segue (o just validar mostra).
# Se o dump falhar com o banco no ar, o resto do backup continua e o erro fica no log.
if [[ "${1:-}" == "--simular" ]]; then echo "pg_dump da Central em $COPIA/central.dump (se o container estiver no ar)"
else python3 "$RAIZ/tools/central/pg.py" dump "$COPIA/central.dump" --se-no-ar || echo "AVISO: pg_dump da Central falhou (veja acima); o resto do backup segue"; fi
[[ -d "$COPIA" ]] && PASTAS+=("$COPIA")
# Cofre do KeePassXC e chave do age (fora das pastas acima): entram sempre, onde estiverem. A lista vem do validar.py,
# a mesma que o just validar confere no último snapshot.
mapfile -t CRITICOS < <(python3 "$RAIZ/tools/validar/validar.py" --criticos)
((${#CRITICOS[@]})) && PASTAS+=("${CRITICOS[@]}")
if [[ "${1:-}" == "--simular" ]]; then echo "restic backup ${PASTAS[*]}"; echo "restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 12 --prune"; exit 0; fi
restic backup "${PASTAS[@]}" --exclude-caches --exclude node_modules --exclude bin --exclude obj --tag diario
restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 12 --prune --tag diario
restic check --read-data-subset=2%
# Id do snapshot pelo --json: a última linha do --compact é um separador "-----", que o argparse lia como opção.
snap="$(restic snapshots --latest 1 --json | python3 -c 'import json,sys; s=json.load(sys.stdin) or [{}]; print(s[-1].get("short_id", ""))')"
python3 "$RAIZ/tools/nucleo/nucleo.py" evento backup.concluido "{\"snapshot\": \"$snap\"}" --fonte backup >/dev/null 2>&1 || true
