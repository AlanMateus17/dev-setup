"""Casca da Minha AMtech (fase A1, ADR 0027): os 7 destinos e onde cada tela da v1 mora agora.

Os destinos (nome, ícone, se vão na barra do celular, o trabalho e os elementos) vêm de data/central-telas.json,
a fonte única. Aqui fica só o que é da Central do notebook: em que destino cada rota antiga entrou.
"""
from __future__ import annotations

import json
from pathlib import Path

ARQUIVO = Path(__file__).resolve().parents[2] / "data" / "central-telas.json"

# Mesmo desenho do protótipo (docs/central/prototipo/app.js, ícones Lucide, ISC); test_casca confere que batem.
# Cor só por currentColor; o furo da logo usa as classes .furo e .furo-traco (a CSP proíbe style= inline).
ICONES = {
    "home": "<path d=\"m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"M9 22V12h6v10\"/>",
    "send": "<path d=\"m22 2-7 20-4-9-9-4Z\"/><path d=\"M22 2 11 13\"/>",
    "book": "<path d=\"M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z\"/><path d=\"M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z\"/>",
    "cap": "<path d=\"M22 10v6M2 10l10-5 10 5-10 5z\"/><path d=\"M6 12v5c3 3 9 3 12 0v-5\"/>",
    "trend": "<path d=\"m22 7-8.5 8.5-5-5L2 17\"/><path d=\"M16 7h6v6\"/>",
    "code": "<path d=\"m16 18 6-6-6-6\"/><path d=\"m8 6-6 6 6 6\"/>",
    "bell": "<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\"/><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\"/>",
    "search": "<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>",
    "wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z\"/>",
    "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>",
    "check": "<path d=\"M20 6 9 17l-5-5\"/>",
    "play": "<path d=\"M6 3l14 9-14 9z\"/>",
    "flame": "<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z\"/>",
    "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>",
    "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>",
    "chev": "<path d=\"m9 18 6-6-6-6\"/>",
    "award": "<circle cx=\"12\" cy=\"8\" r=\"6\"/><path d=\"M15.48 12.89 17 22l-5-3-5 3 1.52-9.11\"/>",
    "target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>",
    "pencil": "<path d=\"M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z\"/>",
    "calendar": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M16 2v4M8 2v4M3 10h18\"/>",
    "layers": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z\"/><path d=\"m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65\"/><path d=\"m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65\"/>",
    "rotate": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>",
    "moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>",
    "focus": "<path d=\"M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3\"/>",
    "help": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/><path d=\"M12 17h.01\"/>",
    "video": "<path d=\"m16 13 5.22 3.48a.5.5 0 0 0 .78-.42V7.87a.5.5 0 0 0-.75-.43L16 10.5\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>",
    "artigo": "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/><path d=\"M10 9H8M16 13H8M16 17H8\"/>",
    "lab": "<path d=\"M10 2v7.31\"/><path d=\"M14 9.3V2\"/><path d=\"M8.5 2h7\"/><path d=\"M14 9.3a6.5 6.5 0 1 1-4 0\"/><path d=\"M5.52 16h12.96\"/>",
    "terminal": "<path d=\"m4 17 6-6-6-6\"/><path d=\"M12 19h8\"/>",
    "menu": "<path d=\"M4 6h16M4 12h16M4 18h16\"/>",
    "sidebar": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>",
    "caixa": "<path d=\"M22 12h-6l-2 3h-4l-2-3H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>",
    "fora": "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>",
}
LOGO = {
    "simbolo": ("0 0 120 124", "<g stroke=\"currentColor\" stroke-width=\"8\" stroke-linecap=\"round\" fill=\"none\"><line x1=\"60\" y1=\"36\" x2=\"60\" y2=\"10\"/><line x1=\"60\" y1=\"36\" x2=\"35\" y2=\"15\"/><line x1=\"60\" y1=\"36\" x2=\"85\" y2=\"15\"/><line x1=\"60\" y1=\"100\" x2=\"38\" y2=\"113\"/><line x1=\"60\" y1=\"100\" x2=\"82\" y2=\"113\"/><line x1=\"60\" y1=\"100\" x2=\"60\" y2=\"114\"/></g><g fill=\"currentColor\"><circle cx=\"60\" cy=\"9\" r=\"7\"/><circle cx=\"33\" cy=\"14\" r=\"7\"/><circle cx=\"87\" cy=\"14\" r=\"7\"/><circle cx=\"60\" cy=\"36\" r=\"13\"/><rect x=\"56\" y=\"44\" width=\"8\" height=\"52\"/><rect x=\"16\" y=\"54\" width=\"88\" height=\"8\" rx=\"4\"/><rect x=\"28\" y=\"68\" width=\"64\" height=\"8\" rx=\"4\"/><rect x=\"40\" y=\"82\" width=\"40\" height=\"8\" rx=\"4\"/><path d=\"M55 90 L65 90 L63 101 L57 101 Z\"/><circle cx=\"37\" cy=\"114\" r=\"7\"/><circle cx=\"83\" cy=\"114\" r=\"7\"/><circle cx=\"60\" cy=\"116\" r=\"7\"/></g><circle cx=\"60\" cy=\"36\" r=\"4.5\" class=\"furo\"/>"),
    "icone": ("0 0 64 64", "<rect width=\"64\" height=\"64\" rx=\"14\" fill=\"currentColor\"/><g class=\"furo\"><rect x=\"10\" y=\"12\" width=\"44\" height=\"7\" rx=\"3.5\"/><rect x=\"16\" y=\"23\" width=\"32\" height=\"7\" rx=\"3.5\"/><rect x=\"22\" y=\"34\" width=\"20\" height=\"7\" rx=\"3.5\"/><rect x=\"29\" y=\"40\" width=\"6\" height=\"7\"/><circle cx=\"19\" cy=\"53\" r=\"4.5\"/><circle cx=\"45\" cy=\"53\" r=\"4.5\"/></g><g class=\"furo-traco\" stroke-width=\"5\" stroke-linecap=\"round\"><line x1=\"32\" y1=\"46\" x2=\"20\" y2=\"53\"/><line x1=\"32\" y1=\"46\" x2=\"44\" y2=\"53\"/></g>"),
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


def icone(nome: str, classe: str = "") -> str:
    return f'<svg class="i {classe}" viewBox="0 0 24 24" aria-hidden="true">{ICONES.get(nome, "")}</svg>'


def logo(nome: str, rotulo: str = "") -> str:
    vb, svg = LOGO[nome]
    aria = f'role="img" aria-label="{rotulo}"' if rotulo else 'aria-hidden="true"'
    classe = "icone-marca" if nome == "icone" else ""
    return f'<svg class="{classe}" viewBox="{vb}" {aria}>{svg}</svg>'
