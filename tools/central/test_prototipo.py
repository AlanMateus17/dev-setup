import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import prototipo  # noqa: E402


class TestPrototipo(unittest.TestCase):
    def setUp(self):
        self.d = prototipo.montar()

    def test_todos_os_assuntos_do_mapa_viram_trilha(self):
        mapa = json.loads((prototipo.RAIZ / "data/professor/mapa-assuntos.json").read_text(encoding="utf-8"))
        total = sum(len(t["assuntos"]) for t in self.d["trilhas"])
        self.assertEqual(total, len(mapa["assuntos"]))
        self.assertEqual(self.d["trilhas"][0]["id"], "0")
        self.assertTrue(self.d["trilhas"][-1]["id"].startswith("H"))

    def test_so_ondas_0_e_1(self):
        self.assertTrue(self.d["ofertas"])
        self.assertTrue(all(o["onda"] in (0, 1) for o in self.d["ofertas"]))

    def test_saida_deterministica_e_sem_campos_sensiveis(self):
        t = prototipo.texto(self.d)
        self.assertEqual(t, prototipo.texto(prototipo.montar()))
        for proibido in ("aluno", "senha", "token", "@"):
            self.assertNotIn(f'"{proibido}"', t)

    def test_check_passa_com_arquivo_em_dia(self):
        self.assertEqual(prototipo.SAIDA.read_text(encoding="utf-8"), prototipo.texto(self.d))


if __name__ == "__main__":
    unittest.main()
