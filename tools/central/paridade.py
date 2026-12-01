"""Paridade protótipo × Central: o que o protótipo mostra e a Central ainda não (títulos, abas, botões, campos, links).

Roda no notebook, com a Central no ar (fora do CI, como o e2e_prototipo.py):
    uv run --no-project --with playwright python tools/central/paridade.py --base http://127.0.0.1:8701 --usuario alan
Pede a senha no terminal; grava docs/central/paridade.md (gerado, não edite) e sai com 1 se faltar algo.
"""
from __future__ import annotations

import argparse
import getpass
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "docs" / "central" / "paridade.md"

# tela do protótipo (hash) -> rota da Central. As abas são descobertas no protótipo e pedidas na Central com ?aba=.
TELAS = [("inicio", "/"), ("estudar", "/estudar"), ("trilha/0", "/estudar/trilha/0"), ("aula/0.1", "/estudar/aula/0.1"),
         ("lab/js-navegador", "/estudar/lab/js-navegador"), ("guardar", "/guardar"), ("delegar", "/delegar"), ("criar", "/criar"),
         ("negocios", "/negocios"), ("sistemas", "/sistemas"), ("setup", "/setup"), ("perguntar", "/perguntar"),
         ("auditoria", "/auditoria"), ("configuracoes", "/configuracoes")]

COLETA = """() => {
  const raiz = document.querySelector('main') || document.body;
  const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const txt = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').replace(/\\s+/g, ' ').trim();
  const pega = (sel, tipo) => [...raiz.querySelectorAll(sel)].filter(vis).map((el) => [tipo, txt(el)]).filter((x) => x[1]);
  const campos = [...raiz.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(vis)
    .map((el) => ['campo', (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || el.id || el.type || '').trim()]);
  return [...pega('h1,h2,h3', 'título'), ...pega('[role=tab],.aba', 'aba'), ...pega('button,.btn,summary', 'botão'),
          ...pega('a', 'link'), ...campos];
}"""


def normal(t: str) -> str:
    t = re.sub(r"\d+([.,]\d+)?", "#", t.lower())  # números mudam com o dado real; o que conta é o elemento existir
    return re.sub(r"[^\w#]+", " ", t).strip()


def coletar_prototipo(pg, base: str, tela: str) -> dict[str, list]:
    pg.goto(f"{base}/prototipo/#{tela}")
    pg.wait_for_timeout(400)
    abas = pg.eval_on_selector_all("main [data-aba]", "els => els.map(e => [e.dataset.aba, e.innerText.trim()])")
    if not abas:
        return {"": pg.evaluate(COLETA)}
    saida = {}
    for chave, _nome in abas:
        pg.click(f'main [data-aba="{chave}"]')
        pg.wait_for_timeout(250)
        saida[chave.split(":", 1)[1]] = pg.evaluate(COLETA)
    return saida


def coletar_central(pg, base: str, rota: str, aba: str) -> tuple[int, list]:
    url = f"{base}{rota}" + (f"?aba={aba}" if aba else "")
    r = pg.goto(url)
    return (r.status if r else 0), (pg.evaluate(COLETA) if r and r.ok else [])


# Nome de assunto do mapa ("0.2 · Linguagem…", "H3.1 · …"): qual aparece depende do seu progresso no nucleo.db, não da tela.
ASSUNTO = re.compile(r"^H?\d+(\.\d+){1,2} · ")


def comparar(proto: list, central: list) -> list[tuple[str, str]]:
    tem = {normal(t) for _, t in central}
    vistos, falta = set(), []
    for tipo, t in proto:
        n = normal(t)
        if ASSUNTO.match(t.strip()):
            continue
        if n and n not in tem and (tipo, n) not in vistos and not any(n in x or x in n for x in tem if len(x) > 6):
            vistos.add((tipo, n))
            falta.append((tipo, t))
    return falta


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--base", default="http://127.0.0.1:8701")
    ap.add_argument("--usuario", default="alan")
    a = ap.parse_args()
    senha = getpass.getpass(f"Senha da Central para {a.usuario}: ")
    from playwright.sync_api import sync_playwright
    linhas = ["# Paridade protótipo × Central", "",
              "Gerado por `tools/central/paridade.py`. Não edite. Cada linha é algo que o protótipo mostra e a Central ainda não.", ""]
    total = 0
    with sync_playwright() as p:
        nav = p.chromium.launch()
        pg = nav.new_page(viewport={"width": 1366, "height": 900})
        pg.goto(a.base + "/login")
        pg.fill("input[name=usuario]", a.usuario)
        pg.fill("input[name=senha]", senha)
        pg.click("form button")
        pg.wait_for_load_state()
        for tela, rota in TELAS:
            for aba, proto in coletar_prototipo(pg, a.base, tela).items():
                status, central = coletar_central(pg, a.base, rota, aba)
                falta = proto if status != 200 else comparar(proto, central)
                titulo = f"{tela}" + (f" › {aba}" if aba else "") + f" (`{rota}{'?aba=' + aba if aba else ''}`)"
                if status != 200:
                    linhas.append(f"## {titulo}: tela não existe na Central (HTTP {status}), {len(proto)} elementos")
                elif falta:
                    linhas.append(f"## {titulo}: faltam {len(falta)}")
                else:
                    linhas.append(f"## {titulo}: completo")
                linhas += [f"- {tipo}: {t[:120]}" for tipo, t in falta]
                linhas.append("")
                total += len(falta)
        nav.close()
    linhas.insert(3, f"**Total que falta: {total}.**\n")
    SAIDA.write_text("\n".join(linhas) + "\n", encoding="utf-8")
    print(f"{total} elementos do protótipo faltando na Central. Lista em {SAIDA.relative_to(RAIZ)}.")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
