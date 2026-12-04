"""Motor da Central em NestJS (ADR 0031, N2): o lançador tools/central/api.py e as regras do apps/central-api.

O comportamento da API em si é testado pelo Vitest (apps/central-api/src/**/*.test.ts), que o just check roda.
"""
import contextlib
import io
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import api  # noqa: E402

URL = "postgresql://amtech:SEGREDO@127.0.0.1:5434/central"


class Passos(unittest.TestCase):
    def test_instala_so_o_que_falta(self):
        with tempfile.TemporaryDirectory() as t:
            app = Path(t)
            self.assertEqual(api.passos("testar", app)[0], ["npm", "ci", "--no-audit", "--no-fund"])
            (app / "node_modules").mkdir()
            (app / "gerado" / "prisma").mkdir(parents=True)
            (app / "gerado" / "prisma" / "client.ts").write_text("")
            self.assertEqual(api.passos("testar", app), [["npm", "run", "--silent", "tipos"], ["npm", "test", "--silent"]])
            self.assertEqual(api.passos("instalar", app), [["npm", "run", "--silent", "gerar"]])

    def test_esquema_mais_novo_que_o_cliente_gera_de_novo(self):
        # Depois de um git pull com migração nova, o cliente velho faria o tsc falhar sem dizer por quê.
        import os
        with tempfile.TemporaryDirectory() as t:
            app = Path(t) / "central-api"
            (app / "node_modules").mkdir(parents=True)
            cliente = app / "gerado" / "prisma" / "client.ts"
            cliente.parent.mkdir(parents=True)
            cliente.write_text("")
            esquema = Path(t) / "central-db" / "prisma" / "schema.prisma"
            esquema.parent.mkdir(parents=True)
            esquema.write_text("")
            os.utime(cliente, (1000, 1000))
            os.utime(esquema, (2000, 2000))
            self.assertEqual(api.passos("testar", app)[0], ["npm", "run", "--silent", "gerar"])
            os.utime(cliente, (3000, 3000))
            self.assertEqual(api.passos("testar", app)[0], ["npm", "run", "--silent", "tipos"])

    def test_iniciar_compila_antes(self):
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(api.passos("iniciar", Path(t))[-2:], [["npm", "run", "--silent", "build"], ["npm", "run", "--silent", "iniciar"]])


class Ambiente(unittest.TestCase):
    def test_testar_com_banco_no_ar_passa_a_url(self):
        env, aviso = api.ambiente("testar", {}, lambda: URL, lambda: True)
        self.assertEqual(env["CENTRAL_DATABASE_URL"], URL)
        self.assertEqual(aviso, "")

    def test_testar_com_banco_fora_nao_passa_a_url(self):
        env, aviso = api.ambiente("testar", {}, lambda: URL, lambda: False)
        self.assertNotIn("CENTRAL_DATABASE_URL", env)
        self.assertIn("just ligar", aviso)
        self.assertNotIn("SEGREDO", aviso)

    def test_ci_usa_o_postgres_de_servico(self):
        env, _ = api.ambiente("testar", {"CENTRAL_PG_TESTE": "x"}, lambda: self.fail("não deve ler o .env"), lambda: True)
        self.assertNotIn("CENTRAL_DATABASE_URL", env)

    def test_iniciar_sem_senha_para_com_instrucao(self):
        rodou = []
        saida = io.StringIO()
        env, aviso = api.ambiente("iniciar", {}, lambda: None, lambda: True)
        with contextlib.redirect_stdout(saida):
            codigo = api.executar("iniciar", lambda c, e: rodou.append(c) or 0, (env, aviso))
        self.assertEqual(codigo, 1)
        self.assertEqual(rodou, [])
        self.assertIn("gerar-env.sh central", saida.getvalue())

    def test_para_no_primeiro_passo_que_falha(self):
        rodou = []
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            codigo = api.executar("testar", lambda c, e: rodou.append(c) or 2, ({}, ""))
        self.assertEqual(codigo, 2)
        self.assertEqual(len(rodou), 1)
        self.assertIn("Falhou:", saida.getvalue())


class Usuario(unittest.TestCase):
    """N3: just central-api usuario NOME cria o usuário no Postgres; a senha vai por stdin, nunca por argumento."""

    def test_senhas_diferentes_ou_curtas_nao_mudam_nada(self):
        for respostas in (["senha-longa-123", "outra-senha-456"], ["curta", "curta"]):
            r = iter(respostas)
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertIsNone(api.pedir_senha("alan", lambda _: next(r)))

    def test_senha_vai_por_stdin_e_nao_aparece_no_comando(self):
        respostas = iter(["senha-longa-123", "senha-longa-123"])
        rodou, entregue = [], []
        antes = api.ambiente
        api.ambiente = lambda acao, *a, **k: ({"CENTRAL_DATABASE_URL": "postgresql://x"}, "")
        try:
            codigo = api.usuario("alan", "leitor", rodar=lambda c, e: rodou.append(c) or 0, ler=lambda _: next(respostas),
                                 entregar=lambda c, e, entrada: entregue.append((c, entrada)) or 0)
        finally:
            api.ambiente = antes
        self.assertEqual(codigo, 0)
        cmd, entrada = entregue[0]
        self.assertEqual(cmd, ["node", "dist/src/cli/usuario.js"])
        self.assertNotIn("senha-longa-123", " ".join(cmd + [x for c in rodou for x in c]))
        self.assertEqual(json.loads(entrada), {"nome": "alan", "senha": "senha-longa-123", "papel": "leitor"})

    def test_sem_senha_do_banco_para_antes_de_pedir_a_senha(self):
        antes = api.ambiente
        api.ambiente = lambda acao, *a, **k: ({}, "Falta CENTRAL_DB_SENHA em infra/central/.env")
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                codigo = api.usuario("alan", "dono", ler=lambda _: self.fail("não devia pedir a senha"))
        finally:
            api.ambiente = antes
        self.assertEqual(codigo, 1)


class RegrasDoApp(unittest.TestCase):
    """Segurança e arquitetura que não podem regredir (ADR 0031)."""

    def test_escuta_so_em_127(self):
        main = (api.APP / "src" / "main.ts").read_text(encoding="utf-8")
        self.assertIn('HOST = "127.0.0.1"', main)
        self.assertRegex(main, r"app\.listen\(porta, HOST\)")
        self.assertNotIn("0.0.0.0", main)

    def test_porta_registrada(self):
        portas = json.loads((api.RAIZ / "data" / "portas.json").read_text(encoding="utf-8"))
        self.assertIn(api.PORTA, [r["porta"] for r in portas["reservadas"]])
        self.assertIn(f"?? {api.PORTA}", (api.APP / "src" / "main.ts").read_text(encoding="utf-8"))

    def test_versoes_fixas(self):
        pacote = json.loads((api.APP / "package.json").read_text(encoding="utf-8"))
        for secao in ("dependencies", "devDependencies"):
            for nome, versao in pacote[secao].items():
                self.assertRegex(versao, r"^\d+\.\d+\.\d+$", f"{nome} sem versão fixa")
        self.assertTrue((api.APP / "package-lock.json").is_file())

    def test_prisma_do_app_e_o_mesmo_do_esquema(self):
        meu = json.loads((api.APP / "package.json").read_text(encoding="utf-8"))
        db = json.loads((api.RAIZ / "apps" / "central-db" / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(meu["devDependencies"]["prisma"], db["devDependencies"]["prisma"])
        self.assertEqual(meu["dependencies"]["@prisma/client"], db["devDependencies"]["prisma"])

    def test_cliente_do_prisma_e_gerado_para_o_motor(self):
        schema = (api.RAIZ / "apps" / "central-db" / "prisma" / "schema.prisma").read_text(encoding="utf-8")
        self.assertRegex(schema, r'output\s+=\s+"\.\./\.\./central-api/gerado/prisma"')

    def test_nenhum_sql_fora_do_prisma(self):
        for ts in (api.APP / "src").rglob("*.ts"):
            if ts.name.endswith(".test.ts"):
                continue
            texto = ts.read_text(encoding="utf-8")
            self.assertNotRegex(texto, r"from \"pg\"|\$queryRawUnsafe|\$executeRawUnsafe", ts.name)


if __name__ == "__main__":
    unittest.main()
