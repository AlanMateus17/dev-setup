#!/usr/bin/env python3
"""Teste ponta a ponta do protótipo da Minha AMtech no Chrome (celular 390 px e notebook 1366 px).

    python3 tools/central/e2e_prototipo.py            # no notebook, com Playwright e Chrome instalados
    python3 tools/central/e2e_prototipo.py --fotos    # também grava capturas em /tmp/amtech-prototipo

Fica fora do just check e do CI (precisa de navegador). Sem Playwright ou Chrome, avisa e sai com 0.
Confere: nenhum erro de JavaScript, nada mais largo que a tela, e os fluxos de cada tela.
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
PAGINA = (RAIZ / "docs" / "central" / "prototipo" / "index.html").as_uri()
FOTOS = Path("/tmp/amtech-prototipo")


def chrome() -> str | None:
    for nome in ("google-chrome", "chromium", "chromium-browser"):
        if caminho := shutil.which(nome):
            return caminho
    return None


def rodar(fotos: bool) -> list[str]:
    from playwright.sync_api import sync_playwright

    erros: list[str] = []
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=chrome(), args=["--no-sandbox"])
        for nome, tela in (("cel", {"width": 390, "height": 844}), ("note", {"width": 1366, "height": 860})):
            ctx = nav.new_context(viewport=tela)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e, n=nome: erros.append(f"{n}: {e}"))
            # Fonte do Google indisponível (sem internet) não é erro: a página cai na fonte reserva.
            pg.on("console", lambda m, n=nome: m.type == "error" and "Failed to load resource" not in m.text
                  and erros.append(f"{n} console: {m.text}"))

            def ir(rota: str) -> None:
                pg.goto(f"{PAGINA}#{rota}")
                pg.wait_for_timeout(120)
                largura = pg.evaluate("document.documentElement.scrollWidth")
                assert largura <= tela["width"], f"{nome} #{rota}: {largura}px de largura"
                if fotos:
                    pg.screenshot(path=str(FOTOS / f"{nome}-{rota.replace('/', '_')}.png"), full_page=True)

            # Marca: logo no trilho (notebook) ou ícone no topo (celular)
            ir("inicio")
            seletor = ".marca svg" if nome == "note" else ".icone-marca"
            assert pg.locator(seletor).first.is_visible(), "logo AMTECH não aparece"
            assert pg.evaluate(f"document.querySelector('{seletor}').innerHTML.length") > 200

            # Toda tela abre, inclusive rotas antigas
            for rota in ("delegar", "estudar", "criar", "negocios", "sistemas", "setup", "guardar", "perguntar", "auditoria", "configuracoes", "aula/0.2", "trilha/1", "lab/lab-seguranca"):
                ir(rota)
            for antiga, nova in (("ensinar", "criar"), ("rendas", "negocios"), ("tecnico", "setup")):
                pg.goto(f"{PAGINA}#{antiga}")
                pg.wait_for_timeout(80)
                assert pg.url.endswith("#" + nova), pg.url

            # Abas comuns: Comandos, Camadas e Jornadas
            ir("negocios")
            pg.click('[data-aba="negocios:camadas"]')
            assert pg.locator(".bloco").count() > 50
            pg.fill("[data-filtro-camadas]", "hotmart")
            pg.wait_for_timeout(300)
            assert pg.locator(".bloco").count() >= 1 and "Hotmart" in pg.inner_text("[role=tabpanel]")
            pg.click('[data-aba="negocios:jornadas"]')
            pg.locator("details.jornada summary").first.click()
            pg.locator("[data-jornada]").first.click()
            pg.wait_for_timeout(150)
            assert pg.url.endswith("#delegar") and "jornada" in pg.input_value("#pedido")
            ir("setup")
            pg.click('[data-aba="setup:comandos"]')
            pg.click('[data-receita="backup"]')
            assert "decidir" in pg.inner_text("#toast").lower()
            pg.click('[data-aba="setup:requisitos"]')
            tabelas = pg.locator(".tabela")
            assert tabelas.nth(0).locator("tbody tr").count() == 15, "papéis"
            n_rf = len(json.loads((RAIZ / "data/central-telas.json").read_text(encoding="utf-8"))["requisitos_funcionais"])
            assert tabelas.nth(1).locator("tbody tr").count() == n_rf, "requisitos funcionais"
            pg.click('[data-filtro-req="falta"]')
            assert all("falta" in t for t in pg.locator(".tabela").nth(1).locator("tbody tr").all_inner_texts())
            # Cobertura: cada módulo e dado do setup abre na tela e aba indicadas
            telas_json = json.loads((RAIZ / "data/central-telas.json").read_text(encoding="utf-8"))
            for chave, v in telas_json["cobertura"].items():
                if "tela" not in v:
                    continue
                ir(v["tela"])
                if "aba" in v:
                    pg.click(f'[data-aba="{v["tela"]}:{v["aba"]}"]')
                    pg.wait_for_timeout(40)
                    assert pg.locator(f'[data-aba="{v["tela"]}:{v["aba"]}"][aria-selected="true"]').count() == 1, chave
            ir("setup")
            pg.click('[data-aba="setup:ferramentas"]')
            n_ferr = len(json.loads((RAIZ / "data/ferramentas.json").read_text(encoding="utf-8"))["ferramentas"])
            assert pg.locator("[data-ferramenta]").count() == n_ferr, "ferramentas"
            pg.click('[data-filtro-ferr="laboratorio"]')
            assert 0 < pg.locator("[data-ferramenta]").count() < n_ferr, "filtro de ferramentas"
            pg.click('[data-aba="setup:implantacao"]')
            assert pg.locator("[data-fase]").count() == len(json.loads((RAIZ / "data/implantacao.json").read_text(encoding="utf-8"))["fases"])
            ir("negocios")
            pg.click('[data-aba="negocios:empresas"]')
            assert pg.locator("[data-empresa]").count() == len(json.loads((RAIZ / "data/empresas.json").read_text(encoding="utf-8"))["empresas"])
            ir("setup")

            # Ideias: todas aparecem, o filtro funciona e "Levar para o plano" só vira decisão (nada muda sem o seu ok)
            ideias = json.loads((RAIZ / "data/central-telas.json").read_text(encoding="utf-8"))["ideias"]
            pg.click('[data-aba="setup:ideias"]')
            assert pg.locator("[data-propor-ideia]").count() == sum(x["estado"] == "proposta" for x in ideias), "ideias"
            pg.click('[data-filtro-ideia="futuro"]')
            assert pg.locator("section.cartao h3").count() == sum(x["nivel"] == "futuro" for x in ideias), "filtro de ideias"
            pg.click('[data-filtro-ideia="todos"]')
            pg.click('[data-propor-ideia="ID01"]')
            assert "decidir" in pg.inner_text("#toast").lower()

            # Páginas transversais e o selo de estado de cada tela
            for rota in ("perguntar", "auditoria", "configuracoes"):
                ir(rota)
                assert pg.locator(".selo-estado").count() == 1, rota
            ir("criar")
            pg.click(".selo-estado")
            pg.wait_for_timeout(150)
            assert pg.url.endswith("#setup") and pg.locator('[data-aba="setup:requisitos"][aria-selected="true"]').count() == 1

            # Procura: um bloco do ecossistema abre a tela certa já filtrada
            pg.keyboard.press("Control+k")
            pg.fill("#paleta-busca", "Uptime Kuma")
            pg.wait_for_timeout(80)
            pg.keyboard.press("Enter")
            pg.wait_for_timeout(200)
            assert pg.url.endswith("#sistemas") and "Uptime Kuma" in pg.inner_text("[role=tabpanel]")

            # Menu fixo liga e desliga e é lembrado
            ir("inicio")
            pg.click("#alternar-menu")
            pg.reload()
            pg.wait_for_timeout(120)
            assert pg.evaluate("document.body.classList.contains('sem-menu')")
            pg.click("#alternar-menu")

            # Início: pedido abre a tela certa
            pg.fill("#pedido-inicio", "quero guardar um material")
            pg.press("#pedido-inicio", "Enter")
            pg.wait_for_timeout(120)
            assert pg.url.endswith("#guardar")
            pg.set_input_files("#arquivos", files=[
                {"name": "Certificado Alura - Python.pdf", "mimeType": "application/pdf", "buffer": b"x"},
                {"name": "contracheque-outubro.pdf", "mimeType": "application/pdf", "buffer": b"x"}])
            assert pg.eval_on_selector_all("[data-destino]", "e => e.map(x => x.value)") == ["cursos", "pessoal"]

            # Estudar ampliado: todas as abas abrem; Leituras e Carreira mostram os dados reais
            ir("estudar")
            for aba in ("hoje", "trilhas", "conteudos", "revisar", "leituras", "validar", "carreira", "progresso"):
                pg.click(f'[data-aba="estudar:{aba}"]')
                pg.wait_for_timeout(60)
                assert pg.locator(f'[data-aba="estudar:{aba}"][aria-selected="true"]').count() == 1, aba
            pg.click('[data-aba="estudar:leituras"]')
            assert "Matemática Básica" in pg.inner_text("main")
            pg.click('[data-aba="estudar:carreira"]')
            assert pg.locator("text=Simular").count() == 9
            pg.click('[data-aba="estudar:revisar"]')
            pg.click('[data-receita="erro"]')
            assert "just erro" in pg.inner_text("#toast")

            # Varredura automática e garimpo (ADR 0029)
            ir("guardar")
            pg.click('[data-aba="guardar:varredura"]')
            fontes = len(json.loads((RAIZ / "data/materiais.json").read_text(encoding="utf-8"))["varredura"]["fontes"])
            assert pg.locator(".etiqueta", has_text="só leitura").count() == fontes
            assert "Google Drive" in pg.inner_text("main")
            ir("sistemas")
            pg.click('[data-aba="sistemas:garimpo"]')
            pg.fill("#garimpo-pedido", "parser de NFC-e")
            pg.press("#garimpo-pedido", "Enter")
            assert "just garimpar" in pg.inner_text("#toast")
            assert "só estudo" in pg.inner_text("main")

            # Aula: laboratório no navegador (certo, laço infinito e errado)
            ir("aula/0.2")
            pg.click('.sumario [data-passo="3"]')
            pg.click("[data-rodar]")
            pg.wait_for_timeout(600)
            assert "4 de 4" in pg.inner_text("#saida")
            pg.fill("#codigo", "function implica(p,q){ while(true){} }")
            pg.click("[data-rodar]")
            pg.wait_for_timeout(2400)
            assert "2 s" in pg.inner_text("#saida")

            # Modo foco com protocolo
            pg.click(".palco [data-foco]")
            pg.click("#terminar")
            for i in range(5):
                pg.check(f"#p{i}")
            pg.click("#form-protocolo button[type=submit]")
            assert not pg.is_visible("#foco")

            # Aprovar com número
            pg.click("#abrir-decidir")
            pg.wait_for_timeout(250)
            pg.click('[data-aprovar="d1"]')
            assert "digite 53" in pg.inner_text("#toast").lower()
            ctx.close()
        nav.close()
    return erros


def main(argv: list[str]) -> int:
    try:
        import playwright  # noqa: F401
    except ImportError:
        print("Playwright ausente: pip install playwright (o Chrome do sistema serve)")
        return 0
    if not chrome():
        print("Chrome ausente: o teste de navegador fica para o notebook")
        return 0
    if "--fotos" in argv:
        FOTOS.mkdir(parents=True, exist_ok=True)
    erros = rodar("--fotos" in argv)
    if erros:
        print("\n".join(erros))
        return 1
    print("protótipo: celular e notebook sem erro" + (f"; fotos em {FOTOS}" if "--fotos" in argv else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
