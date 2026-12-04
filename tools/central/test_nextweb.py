"""Tela da Central em Next.js (ADR 0031, N5): o que o nextweb.py roda, versões fixas, porta e segurança da tela."""
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import nextweb  # noqa: E402

PACOTE = json.loads((nextweb.APP / "package.json").read_text(encoding="utf-8"))


class Passos(unittest.TestCase):
    def test_instala_so_o_que_falta_e_o_build_vem_antes_do_tsc(self):
        with tempfile.TemporaryDirectory() as t:
            app = Path(t)
            self.assertEqual(nextweb.passos("testar", app)[0], ["npm", "ci", "--no-audit", "--no-fund"])
            (app / "node_modules").mkdir()
            self.assertEqual(nextweb.passos("testar", app), [
                ["npm", "run", "--silent", "build"], ["npm", "run", "--silent", "tipos"], ["npm", "test", "--silent"]])
            self.assertEqual(nextweb.passos("instalar", app), [["npm", "ci", "--no-audit", "--no-fund"]])
            self.assertEqual(nextweb.passos("iniciar", app)[-1], ["npm", "run", "--silent", "iniciar"])

    def test_para_no_primeiro_passo_que_falha(self):
        feitos = []

        def rodar(cmd, env, cwd):
            feitos.append(cmd)
            return 1

        self.assertEqual(nextweb.executar("testar", rodar, {}), 1)
        self.assertEqual(len(feitos), 1)


class E2E(unittest.TestCase):
    def test_ci_usa_o_postgres_de_servico(self):
        self.assertEqual(nextweb.url_base_e2e({"CENTRAL_PG_TESTE": "postgresql://ci"}), "postgresql://ci")

    def test_sem_banco_pula_com_aviso(self):
        self.assertIsNone(nextweb.url_base_e2e({}, url_banco=lambda: None))
        self.assertIsNone(nextweb.url_base_e2e({}, url_banco=lambda: "postgresql://x", banco_no_ar=lambda: False))
        self.assertEqual(nextweb.url_base_e2e({}, url_banco=lambda: "postgresql://x", banco_no_ar=lambda: True), "postgresql://x")

    def test_banco_descartavel_nunca_o_de_verdade(self):
        texto = (nextweb.APP / "e2e" / "banco.mjs").read_text(encoding="utf-8")
        self.assertIn("central_e2e_", texto)
        self.assertRegex(texto, r"\^central_e2e_\[0-9a-f\]\{8\}\$")  # só apaga banco com esse nome

    def test_senha_do_teste_e_nova_e_vai_por_stdin(self):
        fonte = (Path(nextweb.__file__)).read_text(encoding="utf-8")
        self.assertIn("secrets.token_urlsafe", fonte)
        self.assertIn("input=entrada", fonte)


class Tela(unittest.TestCase):
    def test_versoes_fixas(self):
        for grupo in ("dependencies", "devDependencies"):
            for nome, versao in PACOTE[grupo].items():
                with self.subTest(pacote=nome):
                    self.assertRegex(versao, r"^\d+\.\d+\.\d+$", "versão exata, sem ^ nem ~")

    def test_zod_igual_ao_do_motor(self):
        motor = json.loads((nextweb.RAIZ / "apps" / "central-api" / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(PACOTE["dependencies"]["zod"], motor["dependencies"]["zod"])

    def test_escuta_so_em_127_e_porta_registrada(self):
        self.assertIn("--hostname 127.0.0.1 --port 8710", PACOTE["scripts"]["iniciar"])
        portas = json.loads((nextweb.RAIZ / "data" / "portas.json").read_text(encoding="utf-8"))
        lista = portas["reservadas"]
        self.assertIn(8710, [p["porta"] for p in lista])

    def test_navegador_nunca_fala_com_o_motor(self):
        # O motor só é chamado pelo servidor (lib/api.ts lê cookies() do next/headers); nenhum componente de tela usa fetch.
        for arq in (nextweb.APP / "componentes").rglob("*.tsx"):
            with self.subTest(arquivo=arq.name):
                self.assertNotRegex(arq.read_text(encoding="utf-8"), r"\bfetch\(|8701")
        self.assertIn('from "next/headers"', (nextweb.APP / "lib" / "api.ts").read_text(encoding="utf-8"))

    def test_sem_estilo_inline_por_causa_da_csp(self):
        # A CSP não tem unsafe-inline: atributo style= seria bloqueado no navegador.
        for arq in list((nextweb.APP / "componentes").rglob("*.tsx")) + list((nextweb.APP / "app").rglob("*.tsx")):
            with self.subTest(arquivo=arq.name):
                self.assertNotRegex(arq.read_text(encoding="utf-8"), r"\bstyle=\{")


if __name__ == "__main__":
    unittest.main()
