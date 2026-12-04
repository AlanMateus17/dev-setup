import os
import sys
import tempfile
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import faxina  # noqa: E402


def criar(p: Path, conteudo: bytes = b"x", idade_dias: int = 0) -> Path:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(conteudo)
    if idade_dias:
        t = time.time() - idade_dias * 86400
        os.utime(p, (t, t))
    return p


class TestFaxina(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.raiz = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def varrer(self):
        return faxina.varrer([self.raiz], minimo=1)

    def test_duplicado_so_com_conteudo_igual(self):
        grande = os.urandom(200_000)
        criar(self.raiz / "a" / "foto.jpg", grande)
        criar(self.raiz / "b" / "foto (1).jpg", grande)
        criar(self.raiz / "c" / "outra.jpg", grande[:-1] + b"!")  # mesmo tamanho e mesmo início, conteúdo diferente
        r = self.varrer()
        self.assertEqual(len(r["duplicados"]), 1)
        self.assertEqual({p.name for p in r["duplicados"][0][1]}, {"foto.jpg", "foto (1).jpg"})

    def test_lixo_regeneravel_e_nao_entra_dentro(self):
        criar(self.raiz / "proj" / "package.json", b"{}")
        criar(self.raiz / "proj" / "node_modules" / "lib" / "x.js", b"a" * 1000)
        criar(self.raiz / "proj" / "dist" / "app.js", b"b" * 10)
        criar(self.raiz / "fotos" / "dist" / "viagem.jpg", b"c")  # "dist" fora de projeto não é lixo
        r = self.varrer()
        nomes = {(p.parent.name, p.name) for p, _, _ in r["lixo"]}
        self.assertIn(("proj", "node_modules"), nomes)
        self.assertIn(("proj", "dist"), nomes)
        self.assertNotIn(("fotos", "dist"), nomes)
        self.assertEqual(next(t for p, _, t in r["lixo"] if p.name == "node_modules"), 1000)

    def test_repositorio_clonado_duas_vezes(self):
        for pasta, url in (("dev/dev-setup", "git@github.com:AlanMateus17/dev-setup.git"),
                           ("Documents/dev-setup", "https://github.com/AlanMateus17/dev-setup"),
                           ("dev/outro", "https://github.com/AlanMateus17/outro.git")):
            criar(self.raiz / pasta / ".git" / "config", f'[remote "origin"]\n\turl = {url}\n'.encode())
        r = self.varrer()
        self.assertEqual(list(r["repos"]), ["github.com/alanmateus17/dev-setup"])
        self.assertEqual(len(r["repos"]["github.com/alanmateus17/dev-setup"]), 2)

    def test_instaladores_antigos_so_em_downloads(self):
        criar(self.raiz / "Downloads" / "setup.exe", b"x" * 10, idade_dias=90)
        criar(self.raiz / "Projetos" / "build.exe", b"x" * 10, idade_dias=90)
        r = self.varrer()
        self.assertEqual([(p.name, d >= 89) for p, _, d in r["instaladores"]], [("setup.exe", True)])

    def test_relatorio_nao_quebra_e_diz_que_nada_foi_apagado(self):
        criar(self.raiz / "a.bin", b"1" * 100)
        criar(self.raiz / "b.bin", b"1" * 100)
        criar(self.raiz / "WSL" / "ext4.vhdx", b"0" * 10)
        txt = faxina.relatorio(self.varrer(), [self.raiz], git_status=lambda p: "limpo")
        self.assertIn("Nada foi apagado", txt)
        self.assertIn("ext4.vhdx", txt)
        self.assertTrue((self.raiz / "a.bin").exists() and (self.raiz / "b.bin").exists())

    def test_cli_grava_relatorio(self):
        criar(self.raiz / "x" / "a.txt", b"oi")
        saida = self.raiz / "saida" / "FAXINA.md"
        self.assertEqual(faxina.main(["--pasta", str(self.raiz / "x"), "--saida", str(saida)]), 0)
        self.assertTrue(saida.read_text(encoding="utf-8").startswith("# Faxina"))


if __name__ == "__main__":
    unittest.main()
