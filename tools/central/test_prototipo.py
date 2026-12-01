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

    def test_toda_camada_receita_e_fluxo_tem_tela(self):
        eco = json.loads((prototipo.RAIZ / "data/ecossistema.json").read_text(encoding="utf-8"))
        central = json.loads((prototipo.RAIZ / "data/central.json").read_text(encoding="utf-8"))
        telas = self.d["telas"]
        camadas = [c for t in telas for c in t["camadas"]]
        receitas = [r for t in telas for r in t["receitas"]]
        fluxos = [f for t in telas for f in t["fluxos"]]
        self.assertEqual(sorted(camadas), sorted(c["id"] for c in eco["camadas"]), "camada sem tela ou repetida")
        self.assertEqual(len(fluxos), len(set(fluxos)))
        self.assertEqual(set(fluxos), {f["id"] for f in eco["fluxos"]}, "fluxo sem tela")
        permitidas = {n for n, r in central["receitas"].items() if r["nivel"] != "proibido"}
        self.assertEqual(set(receitas), permitidas, "receita sem tela, proibida numa tela ou inventada")
        self.assertEqual(sum(1 for t in telas if t["barra"]), 5, "a barra do celular tem 5 destinos")

    def test_quinze_papeis_com_estado_honesto(self):
        papeis = self.d["papeis"]
        self.assertEqual(len(papeis), 15)
        self.assertTrue(all(p["prototipo"] in ("atendido", "parcial", "falta") and p["falta"] for p in papeis))

    def test_varredura_nunca_altera_a_origem(self):
        v = json.loads((prototipo.RAIZ / "data/materiais.json").read_text(encoding="utf-8"))["varredura"]
        self.assertTrue(v["fontes"])
        for f in v["fontes"]:
            self.assertTrue(f["somente_leitura"], f["id"])
            self.assertIn(f["fase"], ("M1", "M2", "M3", "M4"), f["id"])
        drive = next(f for f in v["fontes"] if f["tipo"] == "drive")
        self.assertEqual(drive["escopo"], "drive.readonly")
        self.assertLessEqual(v["lote_maximo"], 500)

    def test_requisitos_completos_e_com_estado(self):
        estados = ("pronto", "parcial", "falta")
        self.assertEqual([r["id"] for r in self.d["rf"]], [f"RF{i:02d}" for i in range(1, len(self.d["rf"]) + 1)])
        self.assertEqual([r["id"] for r in self.d["rnf"]], [f"RNF{i:02d}" for i in range(1, len(self.d["rnf"]) + 1)])
        for r in self.d["rf"]:
            self.assertIn(r["estado"], estados, r["id"])
            self.assertTrue(r["fase"], r["id"])
        for r in self.d["rnf"]:
            self.assertIn(r["estado"], estados, r["id"])
            self.assertTrue(r["meta"], r["id"])
        for t in self.d["telas"] + self.d["transversais"]:
            self.assertTrue(t["elementos"], t["id"])
            self.assertTrue(all(e["estado"] in estados for e in t["elementos"]), t["id"])
        self.assertEqual({t["id"] for t in self.d["transversais"]}, {"guardar", "perguntar", "auditoria", "configuracoes"})

    def test_ideias_ficam_fora_do_plano_ate_aprovar(self):
        # PO: ideia nova não cresce o plano sem decisão do Alan; Segurança: toda ideia diz o seu limite.
        destinos = {t["id"] for t in self.d["telas"]}
        papeis = {p["papel"] for p in self.d["papeis"]}
        ideias = self.d["ideias"]
        self.assertEqual([x["id"] for x in ideias], [f"ID{n:02d}" for n in range(1, len(ideias) + 1)])
        for x in ideias:
            self.assertIn(x["nivel"], {"agora", "2027", "futuro"}, x["id"])
            self.assertIn(x["destino"], destinos, x["id"])
            self.assertIn(x["papel"], papeis, x["id"])
            self.assertTrue(x["o_que"] and x["regra"] and x["usa"] and x["custo"], x["id"])
            if x["estado"] == "proposta":
                self.assertNotIn("fase", x, x["id"])
            else:
                self.assertEqual(x["estado"], "aprovada", x["id"])
                self.assertTrue(x.get("fase"), x["id"])
        textos = " ".join(r["texto"] for r in self.d["rf"])
        for x in ideias:
            self.assertNotIn(x["nome"], textos, "ideia virou requisito sem aprovação")
        self.assertIn("## Ideias (fora do plano até você aprovar)", prototipo.requisitos(self.d))

    def test_todo_modulo_e_dado_do_setup_tem_tela(self):
        # Cada pasta de tools/ e cada data/*.json que o protótipo não lê tem tela e aba, ou um motivo escrito para ficar fora.
        raiz = prototipo.RAIZ
        cob = json.loads((raiz / "data" / "central-telas.json").read_text(encoding="utf-8"))["cobertura"]
        fonte = (raiz / "tools" / "central" / "prototipo.py").read_text(encoding="utf-8")
        app = (prototipo.SAIDA.parent / "app.js").read_text(encoding="utf-8")
        modulos = {f"tools/{p.name}" for p in (raiz / "tools").iterdir() if p.is_dir() and not p.name.startswith(("_", "."))}
        dados = {f"data/{p.name}" for p in (raiz / "data").glob("*.json") if f"data/{p.name}" not in fonte}
        self.assertEqual(sorted((modulos | dados) - set(cob)), [], "sem tela na cobertura")
        self.assertEqual(sorted(k for k in cob if not (raiz / k).exists()), [], "cobertura aponta para o que não existe")
        telas = {t["id"] for t in self.d["telas"]} | {t["id"] for t in self.d["transversais"]}
        padrao = {"comandos", "camadas", "jornadas", "guardar", "varredura"}
        for k, v in cob.items():
            if "fora" in v:
                self.assertGreater(len(v["fora"]), 30, k)
                continue
            self.assertIn(v["tela"], telas, k)
            if "aba" in v:
                self.assertTrue(v["aba"] in padrao or f'["{v["aba"]}", "' in app, f"{k}: aba {v['aba']} não existe")
        fora = [k for k, v in cob.items() if "fora" in v]
        self.assertLessEqual(len(fora), 5, "fora demais: a Central precisa cobrir o setup")

    def test_nada_e_buscado_fora_do_computador(self):
        # Segurança: o protótipo não pode pedir nada a servidor de fora (fonte, script, imagem), senão o IP vaza.
        import re
        pasta = prototipo.SAIDA.parent
        for nome in ("index.html", "app.js"):
            texto = (pasta / nome).read_text(encoding="utf-8")
            externos = [u for u in re.findall(r"https?://[^\s\"')]+", texto) if "w3.org" not in u]
            self.assertEqual(externos, [], nome)
        fontes = re.findall(r"url\((fontes/[^)]+)\)", (pasta / "tokens.css").read_text(encoding="utf-8"))
        self.assertTrue(fontes, "tokens.css sem fontes locais")
        for fonte in fontes:
            self.assertTrue((pasta / fonte).is_file(), fonte)
        self.assertTrue((pasta / "fontes" / "OFL.txt").is_file())

    def test_check_passa_com_arquivo_em_dia(self):
        self.assertEqual(prototipo.SAIDA.read_text(encoding="utf-8"), prototipo.texto(self.d))
        self.assertEqual(prototipo.REQUISITOS.read_text(encoding="utf-8"), prototipo.requisitos(self.d))


if __name__ == "__main__":
    unittest.main()
