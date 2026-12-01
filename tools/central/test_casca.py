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
        self.assertIn('<span class="badge">2</span>', html)
        self.assertIn("Central AMtech</title>", web.pagina("Login", "", None))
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


if __name__ == "__main__":
    unittest.main()
