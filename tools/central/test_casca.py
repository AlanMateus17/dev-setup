"""Casca da Central em Jinja2 (ADR 0027, fase A1): templates sem script inline, autoescape ligado e a página saindo do template."""
import re
import sys
import unittest
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
TEMPLATES = AQUI / "templates"

try:
    import web
    TEM_WEB = True
except ImportError:  # pragma: no cover
    TEM_WEB = False


class TestTemplates(unittest.TestCase):
    def test_templates_respeitam_a_csp(self):
        arquivos = sorted(TEMPLATES.glob("*.html"))
        self.assertTrue(arquivos, "a casca precisa de templates/base.html")
        for arq in arquivos:
            texto = re.sub(r"\{#.*?#\}", "", arq.read_text(encoding="utf-8"), flags=re.S)  # comentários Jinja não saem na página
            self.assertEqual(re.findall(r"<script(?![^>]*\bsrc=)[^>]*>", texto), [], f"{arq.name}: script inline")
            self.assertNotRegex(texto, r"\son[a-z]+\s*=", f"{arq.name}: evento inline (onclick=...)")
            self.assertNotIn("style=", texto, f"{arq.name}: estilo inline")
            self.assertNotIn("|safe", texto, f"{arq.name}: |safe desliga o escape")


@unittest.skipUnless(TEM_WEB, "fastapi/jinja2 não instalados (pip install -r tools/central/requirements.txt httpx)")
class TestCasca(unittest.TestCase):
    def test_pagina_sai_do_template_com_escape(self):
        self.assertTrue(web.TEMPLATES.autoescape("base.html"), "autoescape ligado nos .html")
        s = {"csrf": 'x"><script>', "nome": "<b>Alan</b>"}
        html = web.pagina("<img src=x onerror=1>", "<p>corpo pronto</p>", s, 2)
        self.assertIn("<p>corpo pronto</p>", html)
        self.assertNotIn("<img src=x", html)
        self.assertNotIn('x"><script>', html)
        self.assertNotIn("<b>Alan</b>", html)
        self.assertIn('<span class="cont">2</span>', html)
        self.assertIn("Minha AMtech</title>", web.pagina("Login", "", None))
        self.assertNotIn("<nav>", web.pagina("Login", "", None), "sem sessão, sem menu")



class TestContrasteDaCasca(unittest.TestCase):
    def test_cores_da_casca_passam_no_claro_e_no_escuro(self):
        import tokens
        t = tokens.ler()
        pares = [("link", "superficie"), ("texto-2", "superficie"), ("borda-suave", "primaria"), ("branco", "acao"),
                 ("sucesso", "superficie")]  # barra (atual e normal), trilho (normal e atual), selo "pronto"
        for tema in ("claro", "escuro"):
            cores = {**t["claro"], **t[tema]}
            for texto, fundo in pares:
                self.assertGreaterEqual(tokens.contraste(cores[texto], cores[fundo]), 4.5, f"{tema}: {texto} sobre {fundo}")



class TestVisualDoPrototipo(unittest.TestCase):
    def test_icones_e_estilo_iguais_aos_do_prototipo(self):
        import casca
        proto = AQUI.parents[1] / "docs" / "central" / "prototipo"
        js = (proto / "app.js").read_text(encoding="utf-8")
        bloco = js[js.index("const ICONES = {"):js.index("};", js.index("const ICONES = {"))]
        self.assertEqual(dict(re.findall(r"^\s+([a-z]+): '([^']*)',?$", bloco, re.M)), casca.ICONES)
        html = (proto / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("<style>", html, "o visual mora em tools/central/static/amtech.css, fonte única")
        self.assertIn('href="amtech.css"', html)
        self.assertTrue((proto / "amtech.css").read_text(encoding="utf-8").endswith(
            (AQUI / "static" / "amtech.css").read_text(encoding="utf-8")), "cópia do protótipo em dia (tokens.py)")

    def test_assunto_atual_e_semana(self):
        import minha
        cat = {"trilhas": [{"id": "0", "assuntos": [{"id": "0.1", "depende": []}, {"id": "0.2", "depende": ["0.1"]},
                                                    {"id": "0.3", "depende": ["0.2"]}]}]}
        self.assertEqual(minha.assunto_atual(cat, {})["id"], "0.1")
        self.assertEqual(minha.assunto_atual(cat, {"0.1": 3})["id"], "0.2", "liberado depois da prova (nível 3)")
        self.assertEqual(minha.assunto_atual(cat, {"0.1": 3, "0.3": 1})["id"], "0.3", "o começado vem antes")
        self.assertIsNone(minha.assunto_atual(cat, {"0.1": 3, "0.2": 4, "0.3": 3}))


if __name__ == "__main__":
    unittest.main()
