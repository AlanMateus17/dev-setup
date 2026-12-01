#!/usr/bin/env python3
"""Postgres da Central (ADR 0030, fase N1): estado, migrações, dump para o backup e teste de restauração.

    python3 tools/central/pg.py estado            # no ar? quais migrações do Prisma faltam?
    python3 tools/central/pg.py migrar            # prisma migrate deploy (URL montada do infra/central/.env, sem mostrar)
    python3 tools/central/pg.py dump ARQUIVO      # pg_dump -Fc (o scripts/wsl/backup.sh usa; arquivo com chmod 600)
    python3 tools/central/pg.py restaurar-teste   # dump → banco temporário → confere linha por tabela → apaga o temporário

Por padrão fala com o container (docker compose exec, nada de cliente Postgres na máquina).
Com CENTRAL_DATABASE_URL no ambiente, usa o psql, o pg_dump e o pg_restore da máquina (é como os testes rodam).
Nunca imprime a senha. Só biblioteca padrão.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Callable
from urllib.parse import quote, urlsplit, urlunsplit

RAIZ = Path(__file__).resolve().parents[2]
COMPOSE = RAIZ / "infra" / "central" / "compose.yaml"
ENV = RAIZ / "infra" / "central" / ".env"
APP = RAIZ / "apps" / "central-db"
MIGRACOES = APP / "prisma" / "migrations"
SERVICO, USUARIO, BANCO, PORTA = "central-db", "amtech", "central", 5434
BANCO_TESTE = "central_restauro_teste"

Rodar = Callable[..., tuple[int, bytes, str]]


def rodar(cmd: list[str], entrada: bytes | None = None, timeout: int = 600) -> tuple[int, bytes, str]:
    """(código, saída em bytes, erro em texto). Programa ausente ou tempo esgotado viram código 127/124, sem exceção."""
    try:
        p = subprocess.run(cmd, input=entrada, capture_output=True, timeout=timeout)
    except FileNotFoundError:
        return 127, b"", f"{cmd[0]} não encontrado"
    except subprocess.TimeoutExpired:
        return 124, b"", f"{cmd[0]} passou de {timeout} s"
    return p.returncode, p.stdout, p.stderr.decode(errors="replace")


# ------------------------------------------------------------------ configuração
def ler_env(arquivo: Path = ENV) -> dict[str, str]:
    if not arquivo.exists():
        return {}
    dados = {}
    for linha in arquivo.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", linha.strip())
        if m:
            dados[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    return dados


def url(env: dict[str, str] | None = None) -> str | None:
    """CENTRAL_DATABASE_URL do ambiente ou, sem ela, a do container (127.0.0.1:5434) com a senha do .env."""
    if os.environ.get("CENTRAL_DATABASE_URL"):
        return os.environ["CENTRAL_DATABASE_URL"]
    senha = (ler_env() if env is None else env).get("CENTRAL_DB_SENHA")
    if not senha:
        return None
    return f"postgresql://{USUARIO}:{quote(senha, safe='')}@127.0.0.1:{PORTA}/{BANCO}"


def com_banco(u: str, banco: str) -> str:
    p = urlsplit(u)
    return urlunsplit((p.scheme, p.netloc, "/" + banco, p.query, p.fragment))


class Alvo:
    """Onde rodar psql, pg_dump e pg_restore: dentro do container (padrão) ou na máquina, por URL."""

    def __init__(self, url_local: str | None = None):
        self.url_local = url_local

    @classmethod
    def padrao(cls) -> "Alvo":
        return cls(os.environ.get("CENTRAL_DATABASE_URL") or None)

    @property
    def banco(self) -> str:
        return urlsplit(self.url_local).path.lstrip("/") if self.url_local else BANCO

    def cmd(self, prog: str, banco: str, *args: str) -> list[str]:
        if self.url_local:
            return [prog, "-d", com_banco(self.url_local, banco), *args]
        return ["docker", "compose", "-f", str(COMPOSE), "exec", "-T", SERVICO, prog, "-U", USUARIO, "-d", banco, *args]


def migracoes_no_repo(pasta: Path = MIGRACOES) -> list[str]:
    return sorted(d.name for d in pasta.iterdir() if (d / "migration.sql").exists()) if pasta.exists() else []


# ------------------------------------------------------------------ consultas
def _sql(alvo: Alvo, banco: str, sql: str, r: Rodar) -> tuple[int, list[str], str]:
    rc, out, err = r(alvo.cmd("psql", banco, "-X", "-q", "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql))
    return rc, [l for l in out.decode(errors="replace").splitlines() if l.strip()], err


def no_ar(alvo: Alvo, r: Rodar = rodar) -> bool:
    rc, linhas, _ = _sql(alvo, alvo.banco, "SELECT 1", r)
    return rc == 0 and linhas == ["1"]


def aplicadas(alvo: Alvo, r: Rodar = rodar, banco: str | None = None) -> list[str] | None:
    """Migrações do Prisma terminadas e não desfeitas; [] se o Prisma nunca rodou; None se não deu para perguntar."""
    rc, linhas, err = _sql(alvo, banco or alvo.banco,
                           "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL "
                           "AND rolled_back_at IS NULL ORDER BY migration_name", r)
    if rc == 0:
        return linhas
    return [] if "_prisma_migrations" in err and "does not exist" in err else None


def estado(alvo: Alvo | None = None, r: Rodar = rodar, no_repo: list[str] | None = None) -> dict:
    alvo = alvo or Alvo.padrao()
    no_repo = migracoes_no_repo() if no_repo is None else no_repo
    if not no_ar(alvo, r):
        return {"no_ar": False, "aplicadas": None, "pendentes": no_repo}
    feitas = aplicadas(alvo, r)
    return {"no_ar": True, "aplicadas": feitas, "pendentes": [m for m in no_repo if feitas is None or m not in feitas]}


def contagens(alvo: Alvo, banco: str, r: Rodar = rodar) -> dict[str, int] | None:
    """Linhas por tabela central_* (e _prisma_migrations): a impressão digital que o teste de restauração compara."""
    rc, tabelas, _ = _sql(alvo, banco, "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' "
                          "AND (table_name LIKE 'central\\_%' OR table_name = '_prisma_migrations') ORDER BY 1", r)
    if rc != 0:
        return None
    if not tabelas:
        return {}
    uniao = " UNION ALL ".join(f"SELECT '{t}', count(*) FROM \"{t}\"" for t in tabelas if re.fullmatch(r"[a-z_]+", t))
    rc, linhas, _ = _sql(alvo, banco, uniao, r)
    if rc != 0:
        return None
    return {t: int(n) for t, n in (l.split("|") for l in linhas)}


# ------------------------------------------------------------------ ações
def dump(alvo: Alvo, arquivo: Path, r: Rodar = rodar) -> tuple[bool, str]:
    rc, out, err = r(alvo.cmd("pg_dump", alvo.banco, "-Fc", "--no-owner", "--no-privileges"))
    if rc != 0 or not out:
        return False, f"pg_dump falhou: {err.strip()[:300] or 'saída vazia'}"
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(arquivo, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(out)
    os.chmod(arquivo, 0o600)
    return True, f"dump da Central em {arquivo} ({len(out) // 1024} KB)"


def restaurar_teste(alvo: Alvo | None = None, r: Rodar = rodar) -> tuple[bool, str]:
    """Faz o dump do banco de verdade, restaura num banco temporário e confere linha por tabela. Sempre apaga o temporário."""
    alvo = alvo or Alvo.padrao()
    original = contagens(alvo, alvo.banco, r)
    if original is None:
        return False, "Postgres da Central fora do ar ou sem acesso (just ligar)"
    if not original:
        return False, "o banco da Central está vazio: rode just central-db migrar antes"
    rc, copia, err = r(alvo.cmd("pg_dump", alvo.banco, "-Fc", "--no-owner", "--no-privileges"))
    if rc != 0 or not copia:
        return False, f"pg_dump falhou: {err.strip()[:300]}"
    try:
        for sql in (f'DROP DATABASE IF EXISTS "{BANCO_TESTE}"', f'CREATE DATABASE "{BANCO_TESTE}"'):
            rc, _, err = _sql(alvo, "postgres", sql, r)
            if rc != 0:
                return False, f"não criou o banco temporário: {err.strip()[:300]}"
        rc, _, err = r(alvo.cmd("pg_restore", BANCO_TESTE, "--no-owner", "--no-privileges", "--exit-on-error"), copia)
        if rc != 0:
            return False, f"pg_restore falhou: {err.strip()[:300]}"
        restaurado = contagens(alvo, BANCO_TESTE, r)
        if restaurado != original:
            dif = sorted(t for t in set(original) | set(restaurado or {}) if original.get(t) != (restaurado or {}).get(t))
            return False, "a cópia restaurada não bate com o banco nestas tabelas: " + ", ".join(dif)
        return True, f"restauração conferida: {len(original)} tabelas, {sum(original.values())} linhas iguais"
    finally:
        _sql(alvo, "postgres", f'DROP DATABASE IF EXISTS "{BANCO_TESTE}"', r)


def migrar(r: Rodar = rodar) -> tuple[bool, str]:
    """prisma migrate deploy em apps/central-db, com a URL só no ambiente do processo."""
    u = url()
    if not u:
        return False, "falta CENTRAL_DB_SENHA em infra/central/.env: bash scripts/wsl/gerar-env.sh central"
    if not (APP / "node_modules" / ".bin" / "prisma").exists():
        rc, _, err = r(["npm", "ci", "--prefix", str(APP), "--no-audit", "--no-fund"], timeout=900)
        if rc != 0:
            return False, f"npm ci em apps/central-db falhou: {err.strip()[-300:]}"
    env = {**os.environ, "CENTRAL_DATABASE_URL": u}
    p = subprocess.run(["npm", "run", "--silent", "--prefix", str(APP), "migrar"], env=env, capture_output=True, text=True)
    saida = (p.stdout + p.stderr).replace(u, "<url>")
    return p.returncode == 0, saida.strip()[-800:] or ("migrações aplicadas" if p.returncode == 0 else "falhou sem mensagem")


# ------------------------------------------------------------------ linha de comando
def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Postgres da Central (ADR 0030)")
    sub = ap.add_subparsers(dest="acao", required=True)
    sub.add_parser("estado", help="no ar e migrações pendentes")
    sub.add_parser("migrar", help="aplica as migrações do Prisma")
    d = sub.add_parser("dump", help="pg_dump -Fc para um arquivo")
    d.add_argument("arquivo", type=Path)
    d.add_argument("--se-no-ar", action="store_true", help="banco fora do ar: avisa e sai com 0 (para o backup.sh)")
    sub.add_parser("restaurar-teste", help="restaura o dump num banco temporário e confere")
    a = ap.parse_args(argv)

    if a.acao == "estado":
        e = estado()
        if not e["no_ar"]:
            print("Postgres da Central fora do ar: just ligar (o .env vem de bash scripts/wsl/gerar-env.sh central)")
            return 1
        if e["aplicadas"] is None:
            print("Postgres da Central no ar, mas não deu para ler as migrações")
            return 1
        print(f"Postgres da Central no ar · migrações aplicadas: {len(e['aplicadas'])}")
        if e["pendentes"]:
            print(f"Pendentes ({len(e['pendentes'])}): {', '.join(e['pendentes'])} → just central-db migrar")
            return 1
        return 0
    if a.acao == "migrar":
        ok, msg = migrar()
    elif a.acao == "dump":
        alvo = Alvo.padrao()
        if a.se_no_ar and not no_ar(alvo):
            print("Postgres da Central fora do ar: sem dump hoje (just ligar)")
            return 0
        ok, msg = dump(alvo, a.arquivo)
    else:
        ok, msg = restaurar_teste()
    print(msg)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
