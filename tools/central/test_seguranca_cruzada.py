"""Segurança cruzada Python × NestJS (ADR 0031, N3): o motor novo precisa conferir o que o Python assinou.

A fixture apps/central-api/src/seguranca/fixtures/corrente-python.json é escrita pelo Python (banco.py):
uma corrente de auditoria com linhas v1 (SHA-256) e v2 (HMAC), a âncora assinada, um hash de senha scrypt e
os cortes de texto em 500 caracteres. O Vitest do apps/central-api confere tudo com o código TypeScript.
Este teste garante que a fixture é exatamente o que o banco.py produz hoje: se alguém mudar o Python, ele falha.

    python3 tools/central/test_seguranca_cruzada.py --gerar   # reescreve a fixture a partir do banco.py
"""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import banco  # noqa: E402

FIXTURE = Path(__file__).resolve().parents[2] / "apps" / "central-api" / "src" / "seguranca" / "fixtures" / "corrente-python.json"
# Chave só de teste (não é segredo): a de verdade fica em ~/.config/amtech/central-auditoria.key, fora do Git.
CHAVE_TESTE = bytes(range(32))
SENHA_TESTE = "senha-de-teste-123"

# Os valores que mais costumam divergir entre json.dumps (Python) e JSON.stringify (JavaScript).
TEXTOS = [
    'aspas " e barra \\ no meio',
    "acentos: ação, coração, pão, ç",
    "emoji 🔐 e 👩🏽‍💻 (pares substitutos em UTF-16)",
    "controle:\n\t\r\b\f e \x01 \x1f e DEL \x7f",
    "separadores   e   e barra / normal",
    "",
]


def _corte(texto: str) -> str:
    return texto[:500]  # o mesmo corte do banco.auditar (conta caracteres, não bytes nem unidades UTF-16)


def gerar() -> dict:
    linhas, anterior, ident = [], banco.INICIO_CORRENTE, 0
    planos = [  # (assinatura, organizacao_id, usuario_id, origem, acao, alvo, nivel, resultado)
        (1, None, None, "web", "login.falha", "alan", "", "127.0.0.1"),
        (1, 1, 1, "web", "login.ok", "", "", "127.0.0.1"),
        *[(2, 1, 1, "web", "rodar", t, "avisa", t) for t in TEXTOS],
        (2, 1, None, "telegram", "pedido", _corte("🔐" * 300 + "x" * 300), "pede-ok", _corte("é" * 700)),
        (2, None, 2, "web", "logout", "", "", ""),
    ]
    for i, (ass, org, uid, origem, acao, alvo, nivel, resultado) in enumerate(planos):
        ident += 1
        campos = {"quando": f"2026-12-02T10:{i:02d}:00", "organizacao_id": org, "usuario_id": uid, "origem": origem,
                  "acao": acao, "alvo": alvo, "nivel": nivel, "resultado": resultado}
        h = banco._hash_auditoria(anterior, campos, ass, CHAVE_TESTE)
        linhas.append({"id": ident, **campos, "hash_anterior": anterior, "hash": h, "assinatura": ass})
        anterior = h
    primeiro = next(l["id"] for l in linhas if l["assinatura"] == 2)
    ultimo = linhas[-1]
    mac = banco._mac_ancora(ultimo["id"], ultimo["hash"], primeiro, CHAVE_TESTE)
    longos = ["🔐" * 300 + "x" * 300, "a" * 499 + "👩🏽‍💻" + "b" * 10, "curto"]
    return {
        "_aviso": "Gerado por tools/central/test_seguranca_cruzada.py --gerar. Não edite à mão.",
        "chave_hex": CHAVE_TESTE.hex(),
        "inicio_corrente": banco.INICIO_CORRENTE,
        "linhas": linhas,
        "ancora": f"{ultimo['id']} {ultimo['hash']} {primeiro} {mac}",
        "senha": {"texto": SENHA_TESTE, "hash": banco.hash_senha(SENHA_TESTE)},
        "cortes": [{"entrada": t, "saida": _corte(t)} for t in longos],
    }


class TestFixtureDoPython(unittest.TestCase):
    """A fixture continua sendo exatamente o que o banco.py calcula (menos o sal aleatório da senha)."""

    def setUp(self):
        self.f = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_corrente_recalculada_pelo_python_bate(self):
        anterior = self.f["inicio_corrente"]
        for l in self.f["linhas"]:
            campos = {c: l[c] for c in banco._CAMPOS_AUDITORIA}
            with self.subTest(id=l["id"]):
                self.assertEqual(l["hash_anterior"], anterior)
                self.assertEqual(l["hash"], banco._hash_auditoria(anterior, campos, l["assinatura"], CHAVE_TESTE))
            anterior = l["hash"]

    def test_ancora_assinada_pelo_python(self):
        ultimo, h, primeiro, mac = self.f["ancora"].split()
        self.assertEqual(mac, banco._mac_ancora(int(ultimo), h, int(primeiro), CHAVE_TESTE))

    def test_senha_do_python_confere(self):
        self.assertTrue(banco.confere_senha(self.f["senha"]["texto"], self.f["senha"]["hash"]))

    def test_fixture_igual_a_gerada_agora(self):
        nova = gerar()
        for chave in ("chave_hex", "inicio_corrente", "linhas", "ancora", "cortes"):
            self.assertEqual(self.f[chave], nova[chave], f"{chave}: rode python3 {Path(__file__).name} --gerar")

    def test_casos_dificeis_estao_na_fixture(self):
        texto = json.dumps(self.f["linhas"], ensure_ascii=False)
        for trecho in ("🔐", "\\u001f", " ", "ação", "\\\\"):
            self.assertIn(trecho, texto)
        self.assertEqual({l["assinatura"] for l in self.f["linhas"]}, {1, 2})


if __name__ == "__main__":
    if "--gerar" in sys.argv:
        FIXTURE.parent.mkdir(parents=True, exist_ok=True)
        FIXTURE.write_text(json.dumps(gerar(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"fixture escrita em {FIXTURE}")
    else:
        unittest.main()
