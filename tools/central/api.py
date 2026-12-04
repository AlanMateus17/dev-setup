#!/usr/bin/env python3
"""Motor da Central em NestJS (ADR 0031, fase N2): instalar, testar e iniciar o apps/central-api.

    python3 tools/central/api.py instalar   # npm ci + prisma generate (idempotente)
    python3 tools/central/api.py testar     # tipos (tsc) + Vitest; com o Postgres da N1 no ar, testa contra ele também
    python3 tools/central/api.py iniciar    # compila e sobe em http://127.0.0.1:8701/api/saude (Ctrl+C para parar)
    python3 tools/central/api.py usuario alan [--papel dono|leitor|bot]   # cria ou troca a senha no Postgres (pede aqui, sem mostrar)

A URL do banco vem do tools/central/pg.py (CENTRAL_DATABASE_URL ou infra/central/.env) e nunca é impressa.
O just check roda o testar; no CI, o Postgres de serviço entra pelo CENTRAL_PG_TESTE.
"""
from __future__ import annotations

import argparse
import getpass
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Callable

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pg  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
APP = RAIZ / "apps" / "central-api"
PORTA = 8701

Rodar = Callable[[list[str], dict[str, str]], int]


def _rodar(cmd: list[str], env: dict[str, str]) -> int:
    return subprocess.run(cmd, cwd=APP, env=env).returncode


def cliente_velho(app: Path = APP) -> bool:
    """O cliente do Prisma falta ou é mais velho que o esquema (ex.: depois de um git pull com migração nova)."""
    cliente = app / "gerado" / "prisma" / "client.ts"
    esquema = app.parent / "central-db" / "prisma" / "schema.prisma"
    if not cliente.is_file():
        return True
    return esquema.is_file() and esquema.stat().st_mtime > cliente.stat().st_mtime


def passos(acao: str, app: Path = APP) -> list[list[str]]:
    """Os comandos de cada ação, na ordem. Só instala o que falta (node_modules e cliente do Prisma)."""
    antes: list[list[str]] = []
    if not (app / "node_modules").is_dir():
        antes.append(["npm", "ci", "--no-audit", "--no-fund"])
    if acao == "instalar" or cliente_velho(app):
        antes.append(["npm", "run", "--silent", "gerar"])
    if acao == "instalar":
        return antes
    if acao == "testar":
        return antes + [["npm", "run", "--silent", "tipos"], ["npm", "test", "--silent"]]
    if acao == "iniciar":
        return antes + [["npm", "run", "--silent", "build"], ["npm", "run", "--silent", "iniciar"]]
    if acao == "usuario":  # o último passo (node dist/src/cli/usuario.js) recebe a senha por stdin, em usuario()
        return antes + [["npm", "run", "--silent", "build"]]
    raise ValueError(f"ação desconhecida: {acao}")


def ambiente(acao: str, base: dict[str, str] | None = None, url_banco: Callable[[], str | None] = pg.url,
             banco_no_ar: Callable[[], bool] = lambda: pg.no_ar(pg.Alvo.padrao())) -> tuple[dict[str, str], str]:
    """(variáveis para o npm, aviso para mostrar). Nunca devolve a URL no aviso."""
    env = dict(os.environ if base is None else base)
    if acao == "instalar" or env.get("CENTRAL_DATABASE_URL"):
        return env, ""
    if acao == "testar" and env.get("CENTRAL_PG_TESTE"):
        return env, ""
    u = url_banco()
    if not u:
        aviso = "Falta CENTRAL_DB_SENHA em infra/central/.env: rode bash scripts/wsl/gerar-env.sh central."
        return env, aviso if acao == "iniciar" else "Sem senha do banco: os testes com o Postgres de verdade ficam de fora."
    if acao == "testar" and not banco_no_ar():
        return env, "Postgres da Central fora do ar: os testes com o banco de verdade ficam de fora (suba com just ligar)."
    env["CENTRAL_DATABASE_URL"] = u
    return env, ""


def executar(acao: str, rodar: Rodar = _rodar, env_e_aviso: tuple[dict[str, str], str] | None = None) -> int:
    if not shutil.which("npm"):
        print("npm não encontrado: instale o Node 22 (just instalar) e rode de novo.")
        return 127
    env, aviso = env_e_aviso if env_e_aviso is not None else ambiente(acao)
    if aviso:
        print(aviso)
        if acao == "iniciar" and "CENTRAL_DATABASE_URL" not in env:
            return 1
    for cmd in passos(acao):
        if (c := rodar(cmd, env)) != 0:
            print(f"Falhou: {' '.join(cmd)} (código {c}), em apps/central-api.")
            return c
    return 0


def pedir_senha(nome: str, ler: Callable[[str], str] = getpass.getpass) -> str | None:
    """Pede duas vezes sem mostrar; None se não baterem ou forem curtas (a regra é a mesma do Python e do motor)."""
    senha = ler(f"Senha para {nome} (mínimo 12 caracteres): ")
    if senha != ler("Repita a senha: "):
        print("As senhas não batem. Nada mudou.")
        return None
    if len(senha) < 12:
        print("A senha precisa de pelo menos 12 caracteres. Nada mudou.")
        return None
    return senha


def usuario(nome: str, papel: str, rodar: Rodar = _rodar, ler: Callable[[str], str] = getpass.getpass,
            entregar: Callable[[list[str], dict[str, str], bytes], int] | None = None) -> int:
    """Cria ou troca a senha de um usuário no Postgres da Central. A senha vai por stdin, nunca por argumento."""
    env, aviso = ambiente("iniciar")
    if aviso:
        print(aviso)
        return 1
    senha = pedir_senha(nome, ler)
    if senha is None:
        return 1
    if (c := executar("usuario", rodar, (env, ""))) != 0:
        return c
    entrada = json.dumps({"nome": nome, "senha": senha, "papel": papel}).encode()
    cmd = ["node", "dist/src/cli/usuario.js"]
    if entregar is None:
        return subprocess.run(cmd, cwd=APP, env=env, input=entrada).returncode
    return entregar(cmd, env, entrada)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Motor da Central em NestJS (ADR 0031)")
    ap.add_argument("acao", choices=["instalar", "testar", "iniciar", "usuario"])
    ap.add_argument("nome", nargs="?", help="só no usuario: o nome de quem entra")
    ap.add_argument("--papel", choices=["dono", "leitor", "bot"], default="dono")
    a = ap.parse_args(argv)
    if a.acao == "usuario":
        if not a.nome:
            ap.error("diga o nome: just central-api usuario alan")
        return usuario(a.nome, a.papel)
    if a.acao == "iniciar":
        print(f"Subindo em http://127.0.0.1:{PORTA}/api/saude (só nesta máquina).")
    return executar(a.acao)


if __name__ == "__main__":
    sys.exit(main())
