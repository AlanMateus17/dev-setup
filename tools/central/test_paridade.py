"""paridade.py: o que conta como faltando. Nome de assunto depende do progresso no nucleo.db, então não conta; botão e campo contam."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import paridade  # noqa: E402


class TestComparar(unittest.TestCase):
    def test_assunto_depende_do_progresso_e_nao_conta(self):
        proto = [("título", "0.2 · Linguagem matemática e lógica"), ("link", "0.4 · Como o computador funciona"),
                 ("link", "H3.1 · Aprofundamento"), ("botão", "Modo foco"), ("campo", "Escreva com as suas palavras.")]
        falta = paridade.comparar(proto, [("título", "0.1 · Aprender a aprender")])
        self.assertEqual(falta, [("botão", "Modo foco"), ("campo", "Escreva com as suas palavras.")])

    def test_numero_muda_com_o_dado_e_nao_conta(self):
        self.assertEqual(paridade.comparar([("aba", "Comandos (13)")], [("aba", "Comandos (19)")]), [])


if __name__ == "__main__":
    unittest.main()
