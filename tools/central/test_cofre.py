"""Cofre na Central (ADR 0025). Unidade com um keepassxc-cli falso; ponta a ponta com o keepassxc-cli de verdade, se instalado."""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

import cofre as cofre_mod  # noqa: E402

MESTRE = "mestre-de-teste"


class Relogio:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


class CliFalso:
    """Imita o keepassxc-cli: confere a senha mestra que chega pela entrada padrão."""
    def __init__(self):
        self.chamadas = []
        self.cofre = {"06 Código e nuvem/github.com": ("alan", "https://github.com", "códigos de recuperação: 1111", "s3nh@-github"),
                      "01 Bancos e dinheiro/Nubank": ("alan@x", "", "", "s3nh@-nubank")}

    def __call__(self, cmd, input=None, **kw):
        self.chamadas.append(cmd)
        ok = input == f"{MESTRE}\n"
        r = lambda code, out="": subprocess.CompletedProcess(cmd, code, out, "")  # noqa: E731
        if not ok:
            return r(1)
        sub, nome = cmd[1], cmd[-1]
        if sub == "ls":
            return r(0, "".join(f"{n}\n" for n in self.cofre))
        if nome not in self.cofre:
            return r(1)
        u, url, notas, senha = self.cofre[nome]
        if "--totp" in cmd:
            return r(1)
        if "Password" in cmd:
            return r(0, senha + "\n")
        if "Notes" in cmd:
            return r(0, notas + "\n")
        return r(0, f"{u}\n{url}\n")


class TestCofre(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        arq = Path(self.tmp.name) / "c.kdbx"
        arq.write_bytes(b"x")
        self.cli = CliFalso()
        self.relogio = Relogio()
        self.cf = cofre_mod.Cofre(str(arq), "/bin/true", run=self.cli, relogio=self.relogio)

    def tearDown(self):
        self.tmp.cleanup()

    def test_abre_le_e_tranca_por_sessao(self):
        self.assertFalse(self.cf.aberto("tok"))
        with self.assertRaises(PermissionError):
            self.cf.entradas("tok")
        self.cf.abrir("tok", MESTRE, 15)
        self.assertTrue(self.cf.aberto("tok"))
        self.assertFalse(self.cf.aberto("outra-sessao"), "o desbloqueio vale só para a sessão que digitou a senha")
        self.assertEqual(self.cf.entradas("tok", "nubank"), ["01 Bancos e dinheiro/Nubank"])
        self.assertEqual(self.cf.segredo("tok", "06 Código e nuvem/github.com", "senha"), "s3nh@-github")
        d = self.cf.detalhe("tok", "06 Código e nuvem/github.com")
        self.assertEqual((d["usuario"], d["url"], d["tem_totp"], d["tem_notas"]), ("alan", "https://github.com", False, True))
        self.assertNotIn("notas", d, "as notas guardam códigos de recuperação: só vêm no clique")
        self.assertEqual(self.cf.segredo("tok", "06 Código e nuvem/github.com", "notas"), "códigos de recuperação: 1111")
        self.cf.trancar("tok")
        self.assertFalse(self.cf.aberto("tok"))

    def test_so_le_entrada_que_existe(self):
        self.cf.abrir("tok", MESTRE, 5)
        for nome in ("nao/existe", "--help", "-a"):
            with self.assertRaises(KeyError):
                self.cf.segredo("tok", nome, "senha")
        with self.assertRaises(KeyError):
            self.cf.segredo("tok", "01 Bancos e dinheiro/Nubank", "Password")
        self.assertTrue(all(c[-1] != "--help" for c in self.cli.chamadas))

    def test_prazo_vence(self):
        self.cf.abrir("tok", MESTRE, 5)
        self.relogio.t += 5 * 60 + 1
        self.assertFalse(self.cf.aberto("tok"))
        with self.assertRaises(ValueError):
            self.cf.abrir("tok", MESTRE, 7)  # só 5, 15, 30 ou 60

    def test_cinco_erros_bloqueiam(self):
        for _ in range(5):
            with self.assertRaises(ValueError):
                self.cf.abrir("tok", "errada", 15)
        with self.assertRaisesRegex(ValueError, "tentativas"):
            self.cf.abrir("tok", MESTRE, 15)
        self.relogio.t += 15 * 60 + 1
        self.cf.abrir("tok", MESTRE, 15)
        self.assertTrue(self.cf.aberto("tok"))

    def test_confirmar_pelo_celular(self):
        self.cf.abrir("tok", MESTRE, 15)
        self.assertTrue(self.cf.confirmar("tok", MESTRE))
        for _ in range(5):
            self.assertFalse(self.cf.confirmar("tok", "errada"))
        self.assertFalse(self.cf.aberto("tok"), "5 erros no celular trancam o cofre")

    def test_senha_mestra_vai_pela_entrada_padrao(self):
        self.cf.abrir("tok", MESTRE, 15)
        self.cf.segredo("tok", "01 Bancos e dinheiro/Nubank", "senha")
        self.assertTrue(all(MESTRE not in " ".join(c) for c in self.cli.chamadas))


try:
    from fastapi.testclient import TestClient
    TEM_WEB = True
except ImportError:  # pragma: no cover
    TEM_WEB = False


@unittest.skipUnless(TEM_WEB, "fastapi/httpx não instalados")
class TestCofreNaWeb(unittest.TestCase):
    def setUp(self):
        import banco
        from executor import Executor
        from web import criar_app
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        self._seg = os.environ.get("AMTECH_CENTRAL_SEGREDOS")
        os.environ["AMTECH_CENTRAL_SEGREDOS"] = str(t / "segredos")
        self.caminho = t / "nucleo.db"
        banco.migrar(self.caminho)
        con = banco.abrir(self.caminho)
        banco.salvar_usuario(con, "alan", "senha-de-teste-123")
        banco.salvar_usuario(con, "visita", "senha-de-teste-123", "leitor")
        con.close()
        arq = t / "c.kdbx"
        arq.write_bytes(b"x")
        self.cf = cofre_mod.Cofre(str(arq), "/bin/true", run=CliFalso())
        raiz = AQUI.parents[1]
        app = criar_app(raiz, self.caminho, {"notebook.tail0.ts.net"}, Executor(raiz, self.caminho), cofre=self.cf)
        self.local = TestClient(app, base_url="http://127.0.0.1:8700")
        self.celular = TestClient(app, base_url="https://notebook.tail0.ts.net")

    def tearDown(self):
        if self._seg is None:
            os.environ.pop("AMTECH_CENTRAL_SEGREDOS", None)
        else:
            os.environ["AMTECH_CENTRAL_SEGREDOS"] = self._seg
        self.tmp.cleanup()

    def entrar(self, c, usuario="alan"):
        pre = re.search(r'name="pre" value="([^"]+)"', c.get("/login").text).group(1)
        c.post("/login", data={"usuario": usuario, "senha": "senha-de-teste-123", "pre": pre})
        return re.search(r'name="csrf" value="([^"]+)"', c.get("/").text).group(1)

    def abrir(self, c, csrf, mestre=MESTRE):
        return c.post("/cofre/abrir", data={"csrf": csrf, "mestre": mestre, "minutos": "15"}, follow_redirects=False)

    def test_fluxo_no_notebook(self):
        self.assertEqual(self.local.get("/cofre", follow_redirects=False).status_code, 303)
        csrf = self.entrar(self.local)
        self.assertIn("Senha mestra do cofre", self.local.get("/cofre").text)
        self.assertEqual(self.abrir(self.local, csrf, "errada").status_code, 401)
        self.assertEqual(self.abrir(self.local, csrf).status_code, 303)
        lista = self.local.get("/cofre").text
        self.assertIn("github.com", lista)
        self.assertNotIn("s3nh@", lista)
        ver = self.local.get("/cofre/ver", params={"e": "06 Código e nuvem/github.com"}).text
        self.assertIn("Copiar senha", ver)
        self.assertNotIn("s3nh@", ver, "a senha não vem na página, só quando você clica")
        self.assertNotIn("1111", ver, "as notas também não")
        r = self.local.post("/cofre/revelar", data={"csrf": csrf, "e": "06 Código e nuvem/github.com", "campo": "senha"})
        self.assertEqual(r.json(), {"valor": "s3nh@-github"})
        self.assertEqual(r.headers["cache-control"], "no-store")
        r = self.local.post("/cofre/revelar", data={"csrf": "x", "e": "06 Código e nuvem/github.com", "campo": "senha"})
        self.assertEqual(r.status_code, 403)
        aud = self.local.get("/auditoria").text
        self.assertIn("cofre.revelar", aud)
        self.assertNotIn("s3nh@", aud)
        self.assertNotIn(MESTRE, aud)

    def test_celular_pede_a_senha_mestra_de_novo(self):
        csrf = self.entrar(self.celular)
        self.abrir(self.celular, csrf)
        self.assertIn("data-cofre-mestre", self.celular.get("/cofre/ver", params={"e": "01 Bancos e dinheiro/Nubank"}).text)
        base = {"csrf": csrf, "e": "01 Bancos e dinheiro/Nubank", "campo": "senha"}
        self.assertEqual(self.celular.post("/cofre/revelar", data=base).status_code, 401)
        self.assertEqual(self.celular.post("/cofre/revelar", data={**base, "mestre": "errada"}).status_code, 401)
        r = self.celular.post("/cofre/revelar", data={**base, "mestre": MESTRE})
        self.assertEqual(r.json(), {"valor": "s3nh@-nubank"})

    def test_desbloqueio_nao_vaza_para_outra_sessao_e_sair_tranca(self):
        csrf = self.entrar(self.local)
        self.abrir(self.local, csrf)
        csrf2 = self.entrar(self.celular)
        self.assertIn("Senha mestra do cofre", self.celular.get("/cofre").text)
        r = self.celular.post("/cofre/revelar", data={"csrf": csrf2, "e": "01 Bancos e dinheiro/Nubank", "campo": "senha",
                                                     "mestre": MESTRE})
        self.assertEqual(r.status_code, 401)
        self.local.post("/sair", data={"csrf": csrf})
        csrf = self.entrar(self.local)
        self.assertIn("Senha mestra do cofre", self.local.get("/cofre").text)

    def test_o_que_guardar(self):
        csrf = self.entrar(self.local)
        trancado = self.local.get("/cofre", params={"aba": "guardar"}).text
        self.assertIn("Gmail pessoal", trancado)
        self.assertIn("Senha do backup (restic)", trancado)
        self.assertIn("Fora do cofre, de propósito", trancado)
        self.assertIn("Desbloqueie o cofre", trancado)
        self.abrir(self.local, csrf)
        aberto = self.local.get("/cofre", params={"aba": "guardar"}).text
        self.assertRegex(aberto, r"<strong>\d+ de \d+</strong> já estão no cofre")
        self.assertIn("✅", aberto, "o GitHub do cofre de teste aparece como guardado")
        self.assertNotIn("s3nh@", aberto)

    def test_nome_sugerido_e_reconhecido(self):
        """Quem cria a entrada com o título sugerido vê o item marcado como guardado."""
        import senhas
        from web import nome_sugerido
        for i in senhas.inventario():
            if i["tipo"] != "memoria":
                entrada = i.get("entrada") or f'{i["grupo"]}/{nome_sugerido(i)}'
                self.assertTrue(senhas.no_cofre(i, [entrada]), i["nome"])

    def test_leitor_nao_abre(self):
        csrf = self.entrar(self.local, "visita")
        self.assertEqual(self.local.get("/cofre").status_code, 403)
        self.assertEqual(self.local.get("/cofre", params={"aba": "guardar"}).status_code, 403)
        self.assertEqual(self.abrir(self.local, csrf).status_code, 403)
        r = self.local.post("/cofre/revelar", data={"csrf": csrf, "e": "01 Bancos e dinheiro/Nubank", "campo": "senha"})
        self.assertEqual(r.status_code, 403)


@unittest.skipUnless(shutil.which("keepassxc-cli"), "keepassxc-cli não instalado")
class TestCofreDeVerdade(unittest.TestCase):
    """Com o keepassxc-cli real e um cofre descartável (derivação curta para levar segundos)."""
    def test_le_senha_usuario_e_notas(self):
        with tempfile.TemporaryDirectory() as d:
            arq = os.path.join(d, "t.kdbx")
            subprocess.run(["keepassxc-cli", "db-create", "-q", "-p", "-t", "100", arq], input="m\nm\n", text=True,
                           capture_output=True, check=True)
            subprocess.run(["keepassxc-cli", "mkdir", "-q", arq, "06 Código e nuvem"], input="m\n", text=True, capture_output=True)
            subprocess.run(["keepassxc-cli", "add", "-q", "-u", "alan", "--url", "https://github.com", "--notes", "linha 1",
                            "-p", arq, "06 Código e nuvem/github.com"], input="m\nsenha-real-1\nsenha-real-1\n", text=True,
                           capture_output=True, check=True)
            cf = cofre_mod.Cofre(arq)
            self.assertIsNone(cf.indisponivel())
            with self.assertRaises(ValueError):
                cf.abrir("tok", "errada", 15)
            cf.abrir("tok", "m", 15)
            self.assertEqual(cf.entradas("tok"), ["06 Código e nuvem/github.com"])
            d_ = cf.detalhe("tok", "06 Código e nuvem/github.com")
            self.assertEqual((d_["usuario"], d_["url"], d_["tem_notas"]), ("alan", "https://github.com", True))
            self.assertEqual(cf.segredo("tok", "06 Código e nuvem/github.com", "notas"), "linha 1")
            self.assertEqual(cf.segredo("tok", "06 Código e nuvem/github.com", "senha"), "senha-real-1")


if __name__ == "__main__":
    unittest.main()
