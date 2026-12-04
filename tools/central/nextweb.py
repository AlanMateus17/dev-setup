#!/usr/bin/env python3
"""Tela da Central em Next.js (ADR 0031, fase N5): instalar, testar, iniciar e testar de ponta a ponta o apps/central-web.

    python3 tools/central/nextweb.py instalar   # npm ci (idempotente)
    python3 tools/central/nextweb.py testar     # build de produção + tipos (tsc) + Vitest (o just check roda este)
    python3 tools/central/nextweb.py iniciar    # build e sobe em http://127.0.0.1:8710 (o motor precisa estar na 8701)
    python3 tools/central/nextweb.py e2e        # Playwright: Postgres descartável + motor compilado + Next.js de produção

O e2e precisa de um Postgres (CENTRAL_PG_TESTE no CI, ou o da N1 pelo infra/central/.env) e do Chromium do Playwright;
sem um dos dois, avisa e pula (sai com 0), como os testes do motor sem banco. Nada toca o banco "central" de verdade.
"""
from __future__ import annotations

import argparse
import json
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Callable

sys.path.insert(0, str(Path(__file__).resolve().parent))
import api  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
APP = RAIZ / "apps" / "central-web"
PORTA = 8710
USUARIOS_E2E = (("alan", "dono"), ("ana", "dono"), ("maria", "leitor"))

Rodar = Callable[[list[str], dict[str, str], Path], int]


def _rodar(cmd: list[str], env: dict[str, str], cwd: Path) -> int:
    return subprocess.run(cmd, cwd=cwd, env=env).returncode


def passos(acao: str, app: Path = APP) -> list[list[str]]:
    """Os comandos de cada ação, na ordem. Só instala o que falta."""
    antes: list[list[str]] = []
    if acao == "instalar" or not (app / "node_modules").is_dir():
        antes.append(["npm", "ci", "--no-audit", "--no-fund"])
    if acao == "instalar":
        return antes
    if acao == "testar":
        # O build vem primeiro: confere os tipos das telas e gera o next-env.d.ts, que o tsc dos testes usa.
        return antes + [["npm", "run", "--silent", "build"], ["npm", "run", "--silent", "tipos"], ["npm", "test", "--silent"]]
    if acao == "iniciar":
        return antes + [["npm", "run", "--silent", "build"], ["npm", "run", "--silent", "iniciar"]]
    if acao == "e2e":
        return antes + [["npm", "run", "--silent", "build"]]
    raise ValueError(f"ação desconhecida: {acao}")


def ambiente(base: dict[str, str] | None = None) -> dict[str, str]:
    env = dict(os.environ if base is None else base)
    env.setdefault("NEXT_TELEMETRY_DISABLED", "1")
    # Sem baixar navegador no npm ci: o e2e usa o Chromium que já está na máquina (ou o que o CI instala antes).
    env.setdefault("PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD", "1")
    return env


def executar(acao: str, rodar: Rodar = _rodar, env: dict[str, str] | None = None) -> int:
    if not shutil.which("npm"):
        print("npm não encontrado: instale o Node 22 (just instalar) e rode de novo.")
        return 127
    env = ambiente() if env is None else env
    for cmd in passos(acao):
        if (c := rodar(cmd, env, APP)) != 0:
            print(f"Falhou: {' '.join(cmd)} (código {c}), em apps/central-web.")
            return c
    return 0


def url_base_e2e(env: dict[str, str], url_banco: Callable[[], str | None] = api.pg.url,
                 banco_no_ar: Callable[[], bool] = lambda: api.pg.no_ar(api.pg.Alvo.padrao())) -> str | None:
    """De onde criar o banco descartável: o Postgres de serviço do CI ou o da N1 no notebook (se estiver no ar)."""
    if env.get("CENTRAL_PG_TESTE"):
        return env["CENTRAL_PG_TESTE"]
    u = url_banco()
    return u if u and banco_no_ar() else None


def chromium_disponivel(app: Path = APP) -> bool:
    """O Chromium do Playwright fixado em package.json está instalado?"""
    r = subprocess.run(["node", "-e", "const {chromium}=require('@playwright/test');process.stdout.write(chromium.executablePath())"],
                       cwd=app, capture_output=True, text=True)
    return r.returncode == 0 and Path(r.stdout.strip()).is_file()


def e2e(rodar: Rodar = _rodar) -> int:
    env = ambiente()
    base = url_base_e2e(env)
    if not base:
        print("Sem Postgres para o teste de ponta a ponta da tela: pulando (suba com just ligar, ou CENTRAL_PG_TESTE no CI).")
        return 0
    if (c := executar("e2e", rodar, env)) != 0:
        return c
    if not chromium_disponivel():
        print("Sem o Chromium do Playwright: pulando o ponta a ponta (instale com: cd apps/central-web && npx playwright install chromium).")
        return 0
    if (c := api.executar("usuario")) != 0:  # compila o motor (dist/) e gera o cliente do Prisma, se faltar
        return c
    banco_env = {**env, "CENTRAL_PG_TESTE": base}
    criado = subprocess.run(["node", "e2e/banco.mjs", "criar"], cwd=APP, env=banco_env, capture_output=True, text=True)
    if criado.returncode != 0:
        print("Não deu para criar o banco descartável do teste.")
        return criado.returncode
    banco = json.loads(criado.stdout)
    senha = secrets.token_urlsafe(18)
    try:
        with tempfile.TemporaryDirectory() as segredos:
            env_teste = {**env, "CENTRAL_DATABASE_URL": banco["url"], "AMTECH_CENTRAL_SEGREDOS": segredos, "E2E_SENHA": senha}
            for nome, papel in USUARIOS_E2E:
                entrada = json.dumps({"nome": nome, "senha": senha, "papel": papel}).encode()
                r = subprocess.run(["node", "dist/src/cli/usuario.js"], cwd=api.APP, env=env_teste, input=entrada, capture_output=True)
                if r.returncode != 0:
                    print(f"Não deu para criar o usuário {nome} do teste.")
                    return r.returncode
            if (c := rodar(["node", "e2e/banco.mjs", "pedido", banco["url"]], env_teste, APP)) != 0:
                return c
            return rodar(["npx", "playwright", "test"], env_teste, APP)
    finally:
        subprocess.run(["node", "e2e/banco.mjs", "apagar", banco["nome"]], cwd=APP, env=banco_env, capture_output=True)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Tela da Central em Next.js (ADR 0031)")
    ap.add_argument("acao", choices=["instalar", "testar", "iniciar", "e2e"])
    a = ap.parse_args(argv)
    if a.acao == "e2e":
        return e2e()
    if a.acao == "iniciar":
        print(f"Subindo em http://127.0.0.1:{PORTA} (só nesta máquina). O motor precisa estar no ar: just central-api iniciar.")
    return executar(a.acao)


if __name__ == "__main__":
    sys.exit(main())
