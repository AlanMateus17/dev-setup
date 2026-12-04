"""Banco da Central no PostgreSQL (ADR 0030, N1).

- Sempre: o schema.prisma, a migração do Prisma e as migrações SQLite de banco.py têm as mesmas tabelas e colunas;
  o compose segue as regras (127.0.0.1, limite de memória, Postgres 17); pg.py monta os comandos certos.
- Com CENTRAL_PG_TESTE (URL de um Postgres descartável, como o serviço do CI): aplica a migração de verdade,
  confere os dados iniciais e faz o teste de restauração ponta a ponta.
"""
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import banco  # noqa: E402
import pg  # noqa: E402

SCHEMA = pg.APP / "prisma" / "schema.prisma"
MIGRACAO = pg.MIGRACOES / "0001_central_v1" / "migration.sql"
# Tabelas que nasceram no Postgres, depois do nucleo.db (não existem no SQLite do FastAPI).
SO_NO_POSTGRES = {"central_conforto"}  # ADR 0031, N5: perfis e conforto por pessoa
TESTE_PG = os.environ.get("CENTRAL_PG_TESTE")


def colunas_sqlite() -> dict[str, set[str]]:
    with tempfile.TemporaryDirectory() as t:
        caminho = Path(t) / "n.db"
        banco.migrar(caminho)
        con = sqlite3.connect(caminho)
        tabelas = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'central_%'")]
        cols = {tb: {r[1] for r in con.execute(f"PRAGMA table_info({tb})")} for tb in tabelas}
        con.close()
    cols.pop("central_migracoes")  # no Postgres, quem marca as migrações é o _prisma_migrations
    return cols


def colunas_migracao(sql: str) -> dict[str, set[str]]:
    cols = {}
    for tabela, corpo in re.findall(r'CREATE TABLE "(\w+)" \((.*?)\n\);', sql, flags=re.S):
        cols[tabela] = {m for m in re.findall(r'^\s+"(\w+)" ', corpo, flags=re.M)}
    return cols


def colunas_prisma(texto: str) -> dict[str, set[str]]:
    modelos = dict(re.findall(r"^model (\w+) \{(.*?)^\}", texto, flags=re.S | re.M))
    cols = {}
    for nome, corpo in modelos.items():
        tabela = re.search(r'@@map\("(\w+)"\)', corpo).group(1)
        campos = set()
        for linha in corpo.splitlines():
            m = re.match(r"^\s+(\w+)\s+(\w+)(\[\])?\??", linha)
            if not m or m.group(2) in modelos:  # relação (com ou sem lista) não é coluna; String[] é
                continue
            campos.add(m.group(1))
        cols[tabela] = campos
    return cols


class TestEsquema(unittest.TestCase):
    def test_tres_fontes_com_as_mesmas_tabelas_e_colunas(self):
        sqlite_ = colunas_sqlite()
        migracao: dict[str, set[str]] = {}
        for m in pg.migracoes_no_repo():
            migracao.update(colunas_migracao((pg.MIGRACOES / m / "migration.sql").read_text(encoding="utf-8")))
        prisma = colunas_prisma(SCHEMA.read_text(encoding="utf-8"))
        self.assertEqual(set(sqlite_), set(migracao) - SO_NO_POSTGRES, "tabelas do SQLite × migrações do Prisma")
        self.assertEqual(set(migracao), set(prisma), "tabelas da migração × schema.prisma")
        for tabela in sqlite_:
            with self.subTest(tabela=tabela):
                self.assertEqual(sqlite_[tabela], migracao[tabela])
                self.assertEqual(migracao[tabela], prisma[tabela])
        for tabela in SO_NO_POSTGRES:
            with self.subTest(tabela=tabela):
                self.assertEqual(migracao[tabela], prisma[tabela])

    def test_dados_iniciais_e_regras_check_vieram_do_sqlite(self):
        sql = MIGRACAO.read_text(encoding="utf-8")
        for papel in ("'dono'", "'leitor'", "'bot'"):
            self.assertIn(papel, sql)
        self.assertIn("'Grupo AMtech'", sql)
        self.assertIn("('automatico', 'avisa', 'pede-ok')", sql)
        self.assertIn("('pendente', 'aprovada', 'recusada', 'expirada')", sql)

    def test_quando_da_auditoria_continua_texto_por_causa_do_hash(self):
        # O texto exato de "quando" entra no HMAC da corrente; virar TIMESTAMP mudaria o texto e quebraria a verificação.
        self.assertRegex(MIGRACAO.read_text(encoding="utf-8"), r'"quando" TEXT NOT NULL')

    def test_migracoes_numeradas_e_trava_do_prisma(self):
        self.assertEqual(pg.migracoes_no_repo(), ["0001_central_v1", "0002_conforto"])
        self.assertIn('provider = "postgresql"', (pg.MIGRACOES / "migration_lock.toml").read_text(encoding="utf-8"))

    def test_url_so_pelo_ambiente_no_prisma(self):
        cfg = (pg.APP / "prisma.config.ts").read_text(encoding="utf-8")
        self.assertIn('env("CENTRAL_DATABASE_URL")', cfg)
        self.assertNotRegex(cfg, r"postgres(ql)?://")

    def test_compose_so_local_com_limite_e_postgres_17(self):
        c = pg.COMPOSE.read_text(encoding="utf-8")
        self.assertIn('"127.0.0.1:5434:5432"', c)
        self.assertRegex(c, r"mem_limit: \d+m")
        self.assertIn("image: postgres:17-alpine", c)
        self.assertIn("central-dados:/var/lib/postgresql/data", c)
        self.assertIn("${CENTRAL_DB_SENHA:?", c)


class FalsoRodar:
    """Responde aos comandos pelo primeiro trecho que bater; guarda tudo o que foi pedido."""

    def __init__(self, respostas: list[tuple[str, tuple[int, bytes, str]]]):
        self.respostas, self.pedidos = respostas, []

    def __call__(self, cmd, entrada=None, timeout=600):
        texto = " ".join(cmd)
        self.pedidos.append(texto)
        for trecho, resposta in self.respostas:
            if trecho in texto:
                return resposta
        return 0, b"", ""


class TestPg(unittest.TestCase):
    def test_url_escapa_a_senha_e_nao_precisa_de_ambiente(self):
        antes = os.environ.pop("CENTRAL_DATABASE_URL", None)
        try:
            self.assertEqual(pg.url({"CENTRAL_DB_SENHA": "a/b@c"}), "postgresql://amtech:a%2Fb%40c@127.0.0.1:5434/central")
            self.assertIsNone(pg.url({}))
        finally:
            if antes is not None:
                os.environ["CENTRAL_DATABASE_URL"] = antes

    def test_comandos_no_container_e_pela_url(self):
        docker = pg.Alvo().cmd("psql", "central", "-c", "SELECT 1")
        self.assertEqual(docker[:2], ["docker", "compose"])
        self.assertIn("central-db", docker)
        local = pg.Alvo("postgresql://u:s@127.0.0.1:1/x").cmd("pg_dump", "outro")
        self.assertEqual(local, ["pg_dump", "-d", "postgresql://u:s@127.0.0.1:1/outro"])

    def test_estado_fora_do_ar_e_com_pendentes(self):
        fora = FalsoRodar([("SELECT 1", (2, b"", "connection refused"))])
        self.assertEqual(pg.estado(pg.Alvo(), fora, ["0001_a"]), {"no_ar": False, "aplicadas": None, "pendentes": ["0001_a"]})
        nunca = FalsoRodar([("SELECT 1", (0, b"1\n", "")),
                            ("_prisma_migrations", (1, b"", 'ERROR: relation "_prisma_migrations" does not exist'))])
        self.assertEqual(pg.estado(pg.Alvo(), nunca, ["0001_a"])["pendentes"], ["0001_a"])
        em_dia = FalsoRodar([("SELECT 1", (0, b"1\n", "")), ("_prisma_migrations", (0, b"0001_a\n", ""))])
        self.assertEqual(pg.estado(pg.Alvo(), em_dia, ["0001_a"]), {"no_ar": True, "aplicadas": ["0001_a"], "pendentes": []})

    def test_dump_grava_so_para_o_dono(self):
        r = FalsoRodar([("pg_dump", (0, b"PGDMP-conteudo", ""))])
        with tempfile.TemporaryDirectory() as t:
            arq = Path(t) / "sub" / "central.dump"
            ok, _ = pg.dump(pg.Alvo(), arq, r)
            self.assertTrue(ok)
            self.assertEqual(arq.read_bytes(), b"PGDMP-conteudo")
            self.assertEqual(arq.stat().st_mode & 0o777, 0o600)
        self.assertFalse(pg.dump(pg.Alvo(), Path("/nao/usado"), FalsoRodar([("pg_dump", (1, b"", "falhou"))]))[0])

    def test_restauracao_diferente_falha_e_sempre_apaga_o_temporario(self):
        alvo = pg.Alvo("postgresql://u@h:1/central")
        r = FalsoRodar([
            ("information_schema", (0, b"central_usuarios\n", "")),
            ("/central -X -q -tA -v ON_ERROR_STOP=1 -c SELECT 'central_usuarios'", (0, b"central_usuarios|3\n", "")),
            (f"/{pg.BANCO_TESTE} -X -q -tA -v ON_ERROR_STOP=1 -c SELECT 'central_usuarios'", (0, b"central_usuarios|2\n", "")),
            ("pg_dump", (0, b"PGDMP", "")),
        ])
        ok, msg = pg.restaurar_teste(alvo, r)
        self.assertFalse(ok)
        self.assertIn("central_usuarios", msg)
        self.assertIn(f'DROP DATABASE IF EXISTS "{pg.BANCO_TESTE}"', r.pedidos[-1])

    def test_restauracao_com_banco_fora_do_ar(self):
        ok, msg = pg.restaurar_teste(pg.Alvo(), FalsoRodar([("psql", (2, b"", "refused"))]))
        self.assertFalse(ok)
        self.assertIn("just ligar", msg)


@unittest.skipUnless(TESTE_PG, "defina CENTRAL_PG_TESTE (URL de um Postgres descartável) para o teste ponta a ponta")
class TestPostgresDeVerdade(unittest.TestCase):
    """Roda no CI contra o serviço postgres:17. Cria um banco próprio e apaga no fim."""

    BANCO = "central_teste_n1"

    @classmethod
    def setUpClass(cls):
        cls.admin = pg.com_banco(TESTE_PG, "postgres")
        cls.url = pg.com_banco(TESTE_PG, cls.BANCO)
        cls.psql(cls.admin, f'DROP DATABASE IF EXISTS "{cls.BANCO}"')
        cls.psql(cls.admin, f'CREATE DATABASE "{cls.BANCO}"')
        subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", cls.url, "-f", str(MIGRACAO)], check=True)
        cls.alvo = pg.Alvo(cls.url)

    @classmethod
    def tearDownClass(cls):
        cls.psql(cls.admin, f'DROP DATABASE IF EXISTS "{cls.BANCO}"')

    @staticmethod
    def psql(u: str, sql: str) -> str:
        return subprocess.run(["psql", "-X", "-tA", "-v", "ON_ERROR_STOP=1", "-d", u, "-c", sql],
                              check=True, capture_output=True, text=True).stdout.strip()

    def test_migracao_aplica_e_traz_os_dados_iniciais(self):
        self.assertEqual(self.psql(self.url, "SELECT string_agg(id, ',' ORDER BY id) FROM central_papeis"), "bot,dono,leitor")
        self.assertEqual(self.psql(self.url, "SELECT nome FROM central_organizacoes"), "Grupo AMtech")

    def test_regras_check_e_chave_estrangeira_valem(self):
        for sql in ("INSERT INTO central_papeis (id, nivel_max) VALUES ('x', 'qualquer')",
                    "INSERT INTO central_usuarios (organizacao_id, nome, senha_hash, papel, criado) "
                    "VALUES (999, 'a', 'h', 'dono', LOCALTIMESTAMP(0))"):
            with self.subTest(sql=sql), self.assertRaises(subprocess.CalledProcessError):
                self.psql(self.url, sql)

    def test_estado_sem_prisma_mostra_a_migracao_pendente(self):
        e = pg.estado(self.alvo)
        self.assertTrue(e["no_ar"])
        self.assertIn("0001_central_v1", e["pendentes"])

    def test_restauracao_ponta_a_ponta(self):
        self.psql(self.url, "INSERT INTO central_usuarios (organizacao_id, nome, senha_hash, papel, criado) "
                            "SELECT id, 'alan', 'h', 'dono', LOCALTIMESTAMP(0) FROM central_organizacoes "
                            "ON CONFLICT DO NOTHING")
        ok, msg = pg.restaurar_teste(self.alvo)
        self.assertTrue(ok, msg)
        self.assertEqual(self.psql(self.admin, f"SELECT count(*) FROM pg_database WHERE datname = '{pg.BANCO_TESTE}'"), "0")


if __name__ == "__main__":
    unittest.main()
