"""Casca da Minha AMtech (fase A1, ADR 0027): os 7 destinos e onde cada tela da v1 mora agora.

Os destinos (nome, ícone, se vão na barra do celular, o trabalho e os elementos) vêm de data/central-telas.json,
a fonte única. Aqui fica só o que é da Central do notebook: em que destino cada rota antiga entrou.
"""
from __future__ import annotations

import json
from pathlib import Path

ARQUIVO = Path(__file__).resolve().parents[2] / "data" / "central-telas.json"

# Mesmo desenho do protótipo (docs/central/prototipo/app.js); cor só por currentColor.
ICONES = {
    "home": '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    "send": '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    "book": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    "cap": '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    "trend": '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    "code": '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    "wrench": '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    "menu": '<path d="M4 6h16M4 12h16M4 18h16"/>',
}

# Telas da v1 com página própria (GET), na ordem em que aparecem dentro do destino.
TELAS_V1: dict[str, tuple[str, str]] = {
    "/": ("inicio", "Início"),
    "/aprovar": ("inicio", "Aprovar"),
    "/nucleo": ("inicio", "Núcleo: lembretes e tarefas"),
    "/estudo": ("estudar", "Estudo"),
    "/empresas": ("negocios", "Empresas"),
    "/auditoria": ("sistemas", "Auditoria"),
    "/servicos": ("setup", "Serviços"),
    "/comandos": ("setup", "Comandos"),
    "/roteiro": ("setup", "Roteiro de implantação"),
    "/cofre": ("setup", "Cofre"),
    "/ajuda": ("setup", "Ajuda"),
}
# Rotas sem página de índice: só acendem o destino certo no menu.
OUTRAS_ROTAS = {"/prompt": "delegar", "/execucao": "delegar", "/rodar": "setup"}


def destinos() -> list[dict]:
    dados = json.loads(ARQUIVO.read_text(encoding="utf-8"))
    return [{**d, "url": "/" if d["id"] == "inicio" else f"/{d['id']}"} for d in dados["destinos"]]


DESTINOS = destinos()
POR_ID = {d["id"]: d for d in DESTINOS}


def destino_de(caminho: str) -> str | None:
    """Destino de uma rota: o hub (/delegar), uma tela da v1 (/cofre/ver cai em /cofre) ou nenhum (/login)."""
    for d in DESTINOS:
        if d["url"] != "/" and (caminho == d["url"] or caminho.startswith(d["url"] + "/")):
            return d["id"]
    if caminho == "/":
        return "inicio"
    raiz = "/" + caminho.strip("/").split("/", 1)[0]
    if raiz in TELAS_V1:
        return TELAS_V1[raiz][0]
    return OUTRAS_ROTAS.get(raiz)


def telas_de(destino: str) -> list[tuple[str, str]]:
    return [(rota, rotulo) for rota, (d, rotulo) in TELAS_V1.items() if d == destino]


def icone(nome: str) -> str:
    return f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">{ICONES.get(nome, "")}</svg>'
