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

    def test_laboratorios_apontam_para_arquivos_que_existem(self):
        labs = json.loads((prototipo.RAIZ / "data/laboratorios.json").read_text(encoding="utf-8"))["laboratorios"]
        mapa = json.loads((prototipo.RAIZ / "data/professor/mapa-assuntos.json").read_text(encoding="utf-8"))["assuntos"]
        for lab in labs:
            self.assertIn(lab["tipo"], ("navegador", "notebook"), lab["id"])
            self.assertIn(lab["nivel"], ("automatico", "avisa", "pede-ok"), lab["id"])
            if lab["arquivo"]:
                self.assertTrue((prototipo.RAIZ / lab["arquivo"]).exists(), lab["arquivo"])
            for a in lab["assuntos"]:
                self.assertIn(a, mapa, f"{lab['id']}: assunto {a} não existe no mapa")

    def test_leituras_do_akita_tem_link_e_tempo(self):
        leituras = [x for m in self.d["modulos"] for x in m["leituras"]]
        self.assertTrue(leituras)
        self.assertTrue(all(x["url"].startswith("https://") and x["min"] >= 1 for x in leituras))

    def test_materiais_ficam_em_amtech_com_regra_de_ia(self):
        m = json.loads((prototipo.RAIZ / "data/materiais.json").read_text(encoding="utf-8"))
        ids = [d["id"] for d in m["destinos"]]
        self.assertEqual(len(ids), len(set(ids)))
        for d in m["destinos"]:
            self.assertTrue(d["pasta"].startswith(m["raiz"] + "/"), d["id"])
            self.assertIn(d["ia_nuvem"], ("nunca", "trecho", "depois-da-limpeza", "com-termo", "sim"), d["id"])
            self.assertTrue(d["regra"] and d["sinais"], d["id"])
        for sigiloso in ("pessoal", "cursos"):
            self.assertEqual(next(d for d in m["destinos"] if d["id"] == sigiloso)["ia_nuvem"], "nunca")
        fontes = (prototipo.RAIZ / "tools/fontes/fontes.py").read_text(encoding="utf-8")
        self.assertIn("~/AMtech/estudo", fontes)  # o destino estudo é a pasta que as fontes já usam
        self.assertIn("~/AMtech/estudo", ids and [d["pasta"] for d in m["destinos"]])

    def test_check_passa_com_arquivo_em_dia(self):
        self.assertEqual(prototipo.SAIDA.read_text(encoding="utf-8"), prototipo.texto(self.d))


if __name__ == "__main__":
    unittest.main()
