import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import tokens  # noqa: E402

COR = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])|rgba?\(")
PROTO = tokens.RAIZ / "docs" / "central" / "prototipo"
V1 = tokens.RAIZ / "tools" / "central" / "static"
TEMPLATES = tokens.RAIZ / "tools" / "central" / "templates"


def _estilo_do_html(texto: str) -> str:
    """Só o que é CSS ou estilo no HTML: o bloco <style> e os atributos style=."""
    blocos = re.findall(r"<style>(.*?)</style>", texto, flags=re.S)
    atributos = re.findall(r'style="([^"]*)"', texto)
    return "\n".join(blocos + atributos)


class TestTokens(unittest.TestCase):
    def setUp(self):
        self.t = tokens.ler()

    def test_nenhuma_cor_fora_do_arquivo_de_tokens(self):
        # RNFT-D06: cor só em data/tokens-marca.json; a CSS e o JS da Central usam var(--nome).
        alvos = {
            "tools/central/static/central.css": (V1 / "central.css").read_text(encoding="utf-8"),
            "tools/central/static/amtech.css": (V1 / "amtech.css").read_text(encoding="utf-8"),
            "docs/central/prototipo/index.html": _estilo_do_html((PROTO / "index.html").read_text(encoding="utf-8")),
            "docs/central/prototipo/app.js": (PROTO / "app.js").read_text(encoding="utf-8"),
        }
        for arq in sorted(TEMPLATES.glob("*.html")):  # templates Jinja2 da casca (A1): estilo só pela CSS
            alvos[f"tools/central/templates/{arq.name}"] = _estilo_do_html(arq.read_text(encoding="utf-8"))
        # Tela em Next.js (N5): a CSS global e todo componente; a marca.css é gerada destes tokens e fica de fora.
        web = tokens.RAIZ / "apps" / "central-web"
        for arq in [web / "app" / "globals.css", *web.glob("app/**/*.tsx"), *web.glob("componentes/**/*.tsx"), *web.glob("lib/*.ts")]:
            alvos[str(arq.relative_to(tokens.RAIZ))] = arq.read_text(encoding="utf-8")
        for nome, texto in alvos.items():
            self.assertEqual(COR.findall(texto), [], nome)

    def test_toda_variavel_usada_existe(self):
        definidas = set(self.t["claro"]) | set(self.t["medidas"]) | set(self.t["pilhas"])
        textos = [(V1 / "central.css").read_text(encoding="utf-8"), (V1 / "amtech.css").read_text(encoding="utf-8"),
                  (PROTO / "index.html").read_text(encoding="utf-8"),
                  (PROTO / "app.js").read_text(encoding="utf-8")]
        locais = {m for x in textos for m in re.findall(r"--([a-z0-9-]+)\s*:", x)}
        usadas = {m for x in textos for m in re.findall(r"var\(--([a-z0-9-]+)", x)}
        self.assertEqual(sorted(usadas - definidas - locais), [])
        self.assertTrue(set(self.t["escuro"]) <= set(self.t["claro"]), "o escuro só troca cores que existem no claro")

    def test_contraste_minimo_aa(self):
        self.assertEqual(tokens.fracos(self.t), [])
        self.assertTrue(self.t["contraste_grafico"], "botão, borda e foco também são conferidos")
        self.assertEqual(tokens.contraste("#FFFFFF", "#000000"), 21.0)

    def test_alto_contraste_confere_a_7_para_1(self):
        # ADR 0031, item 2: o Alto contraste tem tokens próprios, conferidos pelo teste de contraste (WCAG 1.4.6).
        alto = [p for p in tokens.pares_de_contraste(self.t) if p[0] == "alto contraste"]
        self.assertTrue(alto, "o modo Alto contraste entra na conferência")
        self.assertEqual([p for p in alto if p[3] < 7.0], [])
        self.assertIn(":root.alto-contraste", tokens.css(self.t, "/fontes/", alto=True))
        self.assertNotIn("alto-contraste", tokens.css(self.t, "/fontes/"))

    def test_paginas_carregam_os_tokens_e_a_cor_do_tema_bate(self):
        casca = (TEMPLATES / "base.html").read_text(encoding="utf-8")  # desde a A1, a casca é o template base
        for trecho in ('href="/static/tokens.css"', 'class="tema-auto"', f'content="{self.t["claro"]["primaria"]}"'):
            self.assertTrue(trecho in casca, f"templates/base.html sem {trecho}")
        manifesto = json.loads((V1 / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertEqual(manifesto["theme_color"], self.t["claro"]["primaria"])
        html = (PROTO / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="tokens.css"', html)
        self.assertNotIn("@font-face", html, "as fontes vêm do tokens.css")
        self.assertIn(f'content="{self.t["claro"]["primaria"]}"', html)

    def test_fontes_existem_e_tem_licenca(self):
        for f in self.t["fontes"]:
            self.assertTrue((tokens.FONTES / f["arquivo"]).is_file(), f["arquivo"])
        self.assertTrue((tokens.FONTES / "OFL.txt").is_file())

    def test_gerado_em_dia(self):
        for caminho, conteudo in tokens.saidas(self.t).items():
            self.assertEqual(caminho.read_bytes(), conteudo, caminho)


if __name__ == "__main__":
    unittest.main()
