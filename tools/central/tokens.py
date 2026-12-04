"""Tokens da marca AMTECH (ADR 0028, fase A0): gera a CSS de tokens da Central e do protótipo a partir de data/tokens-marca.json.

Uso: python3 tools/central/tokens.py [--check]
Gera tools/central/static/tokens.css, docs/central/prototipo/tokens.css e apps/central-web/app/marca.css (tela em Next.js, N5)
e copia as fontes (OFL) para o protótipo e para a tela nova, e a amtech.css para o protótipo.
--check falha se algo estiver desatualizado, sem gravar nada.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DADOS = RAIZ / "data" / "tokens-marca.json"
FONTES = RAIZ / "tools" / "central" / "static" / "fontes"
SAIDAS = {  # arquivo gerado → de onde a página busca as fontes
    RAIZ / "tools" / "central" / "static" / "tokens.css": "/static/fontes/",
    RAIZ / "docs" / "central" / "prototipo" / "tokens.css": "fontes/",
}
COPIA_FONTES = RAIZ / "docs" / "central" / "prototipo" / "fontes"
# Tela em Next.js (ADR 0031, N5): mesma marca, com o Alto contraste (classe alto-contraste no <html>) e as fontes em public/.
WEB_CSS = RAIZ / "apps" / "central-web" / "app" / "marca.css"
WEB_FONTES = RAIZ / "apps" / "central-web" / "public" / "fontes"
CONTRASTE_ALTO = 7.0  # Alto contraste confere texto a 7:1 (WCAG 1.4.6, AAA)
ESTILO = RAIZ / "tools" / "central" / "static" / "amtech.css"  # visual da Minha AMtech (fase B1): fonte única
COPIA_ESTILO = RAIZ / "docs" / "central" / "prototipo" / "amtech.css"
AVISO_COPIA = "/* Cópia gerada por tools/central/tokens.py de tools/central/static/amtech.css. Não edite aqui. */\n"
CABECALHO = "/* Arquivo GERADO por tools/central/tokens.py a partir de data/tokens-marca.json. Edite os dados, não este arquivo. */\n"


def ler(caminho: Path = DADOS) -> dict:
    return json.loads(caminho.read_text(encoding="utf-8"))


def css(t: dict, url_fontes: str, alto: bool = False) -> str:
    """CSS de tokens: @font-face, variáveis do modo claro e, só com a classe tema-auto, as do modo escuro.
    Com alto=True (tela em Next.js), também as do Alto contraste, com a classe alto-contraste, que vence o escuro."""
    linhas = [CABECALHO]
    for f in t["fontes"]:
        linhas.append(f'@font-face{{font-family:"{f["familia"]}";font-style:normal;font-weight:{f["peso"]};font-display:swap;'
                      f'src:url({url_fontes}{f["arquivo"]}) format("woff2")}}')
    variaveis = {**t["claro"], **t["medidas"], **t["pilhas"]}
    linhas.append(":root{" + ";".join(f"--{k}:{v}" for k, v in variaveis.items()) + "}")
    linhas.append("@media (prefers-color-scheme: dark){:root.tema-auto{" + ";".join(f"--{k}:{v}" for k, v in t["escuro"].items()) + "}}")
    if alto:
        cores = {k: v for k, v in t["alto_contraste"].items() if not k.startswith("_")}
        linhas.append(":root.alto-contraste,:root.alto-contraste.tema-auto{" + ";".join(f"--{k}:{v}" for k, v in cores.items()) + "}")
    return "\n".join(linhas) + "\n"


def _lum(cor: str) -> float:
    r, g, b = (int(cor.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b)]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contraste(a: str, b: str) -> float:
    """Razão de contraste WCAG 2.1 entre duas cores #RRGGBB."""
    x, y = sorted((_lum(a), _lum(b)), reverse=True)
    return round((x + 0.05) / (y + 0.05), 2)


def pares_de_contraste(t: dict, chave: str = "contraste") -> list[tuple[str, str, str, float]]:
    """(modo, frente, fundo, razão) de cada par pedido, no claro, no escuro e no Alto contraste."""
    saida = []
    alto = {k: v for k, v in t.get("alto_contraste", {}).items() if not k.startswith("_")}
    modos = [("claro", t["claro"]), ("escuro", {**t["claro"], **t["escuro"]})]
    if alto:
        modos.append(("alto contraste", {**t["claro"], **alto}))
    for modo, cores in modos:
        for frente, fundo in t.get(chave, []):
            saida.append((modo, frente, fundo, contraste(cores[frente], cores[fundo])))
    return saida


def fracos(t: dict) -> list[tuple[str, str, str, float]]:
    """Pares abaixo do mínimo: 4,5:1 para texto (7:1 no Alto contraste) e 3:1 para botão, borda e foco."""
    return ([p for p in pares_de_contraste(t) if p[3] < (CONTRASTE_ALTO if p[0] == "alto contraste" else 4.5)]
            + [p for p in pares_de_contraste(t, "contraste_grafico") if p[3] < 3.0])


def saidas(t: dict) -> dict[Path, bytes]:
    tudo = {p: css(t, url).encode("utf-8") for p, url in SAIDAS.items()}
    tudo[WEB_CSS] = css(t, "/fontes/", alto=True).encode("utf-8")
    for arq in sorted(FONTES.iterdir()):
        if arq.suffix in (".woff2", ".txt"):
            tudo[COPIA_FONTES / arq.name] = arq.read_bytes()
            tudo[WEB_FONTES / arq.name] = arq.read_bytes()
    tudo[COPIA_ESTILO] = AVISO_COPIA.encode("utf-8") + ESTILO.read_bytes()
    return tudo


def main(argv: list[str]) -> int:
    t = ler()
    ruins = fracos(t)
    if ruins:
        print("contraste abaixo do mínimo: " + "; ".join(f"{m} {a} sobre {b} = {r}" for m, a, b, r in ruins))
        return 1
    tudo = saidas(t)
    if "--check" in argv:
        velhos = [p for p, b in tudo.items() if not p.exists() or p.read_bytes() != b]
        if velhos:
            print("desatualizado: " + ", ".join(str(p.relative_to(RAIZ)) for p in velhos) + "; rode python3 tools/central/tokens.py")
            return 1
        print("tokens da marca: em dia")
        return 0
    for p, b in tudo.items():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(b)
    print(f"gravados {len(SAIDAS) + 1} arquivos de tokens e {len(tudo) - len(SAIDAS) - 1} fontes")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
