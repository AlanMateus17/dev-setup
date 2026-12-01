"""Testes de ponta a ponta da Central, com um 'just' falso. Precisam de fastapi e httpx; sem eles, são pulados.
No CI: pip install -r tools/central/requirements.txt httpx."""
import os
import re
import sqlite3
import sys
import tempfile
import time
import unittest
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

try:
    from fastapi.testclient import TestClient
    TEM_WEB = True
except ImportError:  # pragma: no cover
    TEM_WEB = False

import banco  # noqa: E402

SENHA = "senha-de-teste-123"


@unittest.skipUnless(TEM_WEB, "fastapi/httpx não instalados (pip install -r tools/central/requirements.txt httpx)")
class TestCentral(unittest.TestCase):
    def setUp(self):
        import prompt
        from executor import Executor
        from web import criar_app
        self._ia = (prompt.ia_local_no_ar, prompt.chamar_ollama)
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        self.registro = t / "chamadas.txt"
        falso = t / "just-falso"
        falso.write_text(f'#!/bin/sh\nprintf "%s\\n" "$@" >> "{self.registro}"\necho "linha 1"\necho "linha 2"\n',
                         encoding="utf-8")
        falso.chmod(0o755)
        self.caminho = t / "nucleo.db"
        self._nucleo_db = os.environ.get("NUCLEO_DB")
        os.environ["NUCLEO_DB"] = str(self.caminho)  # o núcleo (agenda.py, nucleo.py) usa o mesmo banco de teste
        self._seg = os.environ.get("AMTECH_CENTRAL_SEGREDOS")
        os.environ["AMTECH_CENTRAL_SEGREDOS"] = str(t / "segredos")
        banco.migrar(self.caminho)
        con = banco.abrir(self.caminho)
        banco.salvar_usuario(con, "alan", SENHA)
        banco.salvar_usuario(con, "visita", SENHA, "leitor")
        con.close()
        raiz = AQUI.parents[1]
        self.ex = Executor(raiz, self.caminho, comando_just=[str(falso)])
        self.c = TestClient(criar_app(raiz, self.caminho, executor=self.ex), base_url="http://127.0.0.1:8700")

    def tearDown(self):
        import prompt
        for _ in range(100):  # execuções em segundo plano terminam antes de apagar a pasta temporária
            if self.ex.em_andamento() == 0:
                break
            time.sleep(0.05)
        prompt.ia_local_no_ar, prompt.chamar_ollama = self._ia
        if self._seg is None:
            os.environ.pop("AMTECH_CENTRAL_SEGREDOS", None)
        else:
            os.environ["AMTECH_CENTRAL_SEGREDOS"] = self._seg
        if self._nucleo_db is None:
            os.environ.pop("NUCLEO_DB", None)
        else:
            os.environ["NUCLEO_DB"] = self._nucleo_db
        self.tmp.cleanup()

    def entrar(self, usuario="alan", senha=SENHA):
        pre = re.search(r'name="pre" value="([^"]+)"', self.c.get("/login").text).group(1)
        r = self.c.post("/login", data={"usuario": usuario, "senha": senha, "pre": pre}, follow_redirects=False)
        if r.status_code == 303:
            self.csrf = re.search(r'name="csrf" value="([^"]+)"', self.c.get("/").text).group(1)
        return r

    def esperar(self, receita, n=1):
        for _ in range(50):
            if self.ex.em_andamento() == 0 and self.registro.exists():
                return
            time.sleep(0.05)

    def test_sem_login_nao_entra(self):
        for url in ("/", "/comandos", "/aprovar", "/auditoria", "/roteiro", "/estudo", "/empresas", "/servicos", "/nucleo", "/ajuda"):
            self.assertEqual(self.c.get(url, follow_redirects=False).status_code, 303, url)
        self.assertEqual(self.c.get("/api/status").status_code, 401)

    def test_host_e_origem(self):
        self.assertEqual(self.c.get("/login", headers={"host": "evil.com"}).status_code, 400)
        self.entrar()
        r = self.c.post("/rodar", data={"csrf": self.csrf, "receita": "agora"}, headers={"origin": "http://evil.com"})
        self.assertEqual(r.status_code, 403)
        for origem in ("http://127.0.0.1:3000", "null", "http://127.0.0.1"):
            r = self.c.post("/rodar", data={"csrf": self.csrf, "receita": "agora"}, headers={"origin": origem})
            self.assertEqual(r.status_code, 403, origem)
        r = self.c.post("/rodar", data={"csrf": self.csrf, "receita": "agora"}, headers={"origin": "http://127.0.0.1:8700"},
                        follow_redirects=False)
        self.assertEqual(r.status_code, 303)

    def test_login_errado(self):
        self.assertEqual(self.entrar(senha="errada-errada").status_code, 401)

    def test_csrf_obrigatorio(self):
        self.entrar()
        r = self.c.post("/rodar", data={"csrf": "x", "receita": "agora"}, follow_redirects=False)
        self.assertEqual(r.status_code, 403)
        self.assertFalse(self.registro.exists())

    def test_rodar_automatico_sem_shell(self):
        self.entrar()
        r = self.c.post("/rodar", data={"csrf": self.csrf, "receita": "buscar", "a_texto": 'deploy "$(id)"'},
                        follow_redirects=False)
        self.assertEqual(r.status_code, 303)
        self.esperar("buscar")
        chamadas = self.registro.read_text(encoding="utf-8").splitlines()
        self.assertEqual(chamadas[-2:], ["buscar", 'deploy "$(id)"'])
        eid = r.headers["location"].rsplit("/", 1)[1]
        with self.c.stream("GET", f"/execucao/{eid}/eventos") as s:
            texto = "".join(s.iter_text())
        self.assertIn("linha 2", texto)
        self.assertIn("event: fim", texto)

    def test_pede_ok_so_roda_depois_de_aprovar(self):
        self.entrar()
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "backup"})
        time.sleep(0.2)
        self.assertFalse(self.registro.exists(), "backup rodou sem aprovação")
        aid = re.search(r'action="/aprovar/([0-9a-f]+)"', self.c.get("/aprovar").text).group(1)
        r = self.c.post(f"/aprovar/{aid}", data={"csrf": self.csrf, "acao": "aprovar"}, follow_redirects=False)
        self.assertEqual(r.status_code, 303)
        self.esperar("backup")
        self.assertIn("backup", self.registro.read_text(encoding="utf-8"))
        r = self.c.post(f"/aprovar/{aid}", data={"csrf": self.csrf, "acao": "aprovar"})
        self.assertEqual(r.status_code, 409, "aprovação reaproveitada")

    def test_inicio_mostra_e_aprova_o_que_espera_voce(self):
        self.entrar()
        self.assertIn("Nada esperando você", self.c.get("/").text)
        for _ in range(2):
            self.c.post("/rodar", data={"csrf": self.csrf, "receita": "backup"})
        inicio = self.c.get("/").text
        main = inicio.split('<main id="conteudo"', 1)[1]
        self.assertLessEqual(main.count("<section"), 6, "Início com os blocos do protótipo: pedido, continuar, decidir, semana, hoje, rendas")
        self.assertLess(main.index("Para você decidir"), main.index('class="heroi"'), "com pendência, decidir sobe")
        ids = re.findall(r'action="/aprovar/([0-9a-f]+)"', main)
        self.assertEqual(len(ids), 2, "aprova ali mesmo, sem trocar de tela")
        self.assertIn('name="voltar" value="/"', main)
        r = self.c.post(f"/aprovar/{ids[0]}", data={"csrf": self.csrf, "acao": "recusar", "voltar": "/"}, follow_redirects=False)
        self.assertEqual(r.headers["location"], "/", "recusou no Início, volta ao Início")
        r = self.c.post(f"/aprovar/{ids[1]}", data={"csrf": self.csrf, "acao": "aprovar", "voltar": "/"}, follow_redirects=False)
        self.assertTrue(r.headers["location"].startswith("/execucao/"))
        self.esperar("backup")
        self.assertIn("Nada esperando você", self.c.get("/").text)

    def test_inicio_do_prototipo_com_dado_real(self):
        self.entrar()
        inicio = self.c.get("/").text
        self.assertIn("Rendas da onda 0", inicio, "catálogo de data/portfolio.json, como no protótipo")
        self.assertIn("Sem dados ainda", inicio, "sem bloco no nucleo.db, a semana não inventa número")
        self.assertNotIn("exemplo", inicio.lower())
        import telas
        nc = telas.nuc.abrir()
        nc.execute("INSERT INTO dominio (topico, nivel) VALUES ('b-aprender', 3), ('mat-linguagem', 1)")
        nc.execute("INSERT INTO eventos (tipo, fonte, dados) VALUES ('professor.bloco', 'professor', '{\"minutos\": 90}')")
        nc.commit()
        nc.close()
        inicio = self.c.get("/").text
        self.assertIn("0.2 · Linguagem matemática e lógica", inicio, "continua o assunto começado (nível 1)")
        self.assertIn('<span class="num grande">1.5</span> / 20 h', inicio)
        self.assertIn("1 dia(s) seguidos", inicio)

    def test_estudar_do_prototipo_com_dado_real(self):
        self.assertEqual(self.c.get("/estudar", follow_redirects=False).status_code, 303)
        self.entrar()
        abas = ["hoje", "trilhas", "conteudos", "revisar", "leituras", "validar", "carreira", "progresso", "comandos", "camadas", "jornadas"]
        for aba in abas:  # as abas do protótipo, todas no ar
            r = self.c.get(f"/estudar?aba={aba}")
            self.assertEqual(r.status_code, 200, aba)
            self.assertIn(f'href="/estudar?aba={aba}" aria-selected="true"', r.text, aba)
            self.assertNotIn('class="exemplo"', r.text, aba)  # o selo de dado simulado do protótipo nunca aparece
        self.assertIn('href="/estudar?aba=hoje" aria-selected="true"', self.c.get("/estudar?aba=xyz").text, "aba inválida cai em Hoje")
        self.assertIn("0.1 · Aprender a aprender", self.c.get("/estudar").text, "sem nível registrado, começa do primeiro")
        import telas
        nc = telas.nuc.abrir()
        nc.execute("INSERT INTO dominio (topico, nivel) VALUES ('b-aprender', 3), ('mat-linguagem', 1)")
        nc.commit()
        nc.close()
        hoje = self.c.get("/estudar").text
        self.assertIn("0.2 · Linguagem matemática e lógica", hoje, "o assunto atual vem do nucleo.db")
        self.assertIn("1/4", hoje)
        self.assertIn('<span class="estado feito">', self.c.get("/estudar/trilha/0").text, "0.1 feito (nível 3)")
        self.assertEqual(self.c.get("/estudar/trilha/zz").status_code, 404)
        aula = self.c.get("/estudar/aula/0.2?passo=6").text
        self.assertIn("Prova do assunto", aula)
        self.assertIn('name="sub_1" value="mat-linguagem"', aula, "a prova vai para o Professor com o módulo certo")
        self.assertIn("3 de 8 passos", aula, "nível 1 = 3 passos feitos")
        lab = self.c.get("/estudar/lab/js-navegador").text
        self.assertIn("data-rodar", lab, "o lab de JS roda na própria página")
        self.assertIn("Rodar e testar", lab)
        w = self.c.get("/static/lab-worker.js")
        self.assertIn("unsafe-eval", w.headers["content-security-policy"], "só o worker tem unsafe-eval")
        self.assertIn("connect-src 'none'", w.headers["content-security-policy"])
        self.assertNotIn("unsafe", self.c.get("/estudar/lab/js-navegador").headers["content-security-policy"])
        r = self.c.post("/rodar", data={"csrf": self.csrf, "receita": "professor", "subcomando": "prova", "sub_1": "mat-linguagem"},
                        follow_redirects=False)
        self.assertEqual(r.status_code, 303, "o botão da prova passa na allowlist")
        self.assertEqual(self.c.get("/estudo").status_code, 200, "a tela antiga continua no ar")

    def test_paginas_e_recursos_do_prototipo(self):
        import tempfile
        import web as web_mod
        for rota in ("/guardar", "/perguntar", "/configuracoes", "/gaveta", "/paleta.json"):
            self.assertIn(self.c.get(rota, follow_redirects=False).status_code, (303, 401), rota)
        self.entrar()
        for rota, trecho in (("/guardar", "Para onde cada coisa vai"), ("/guardar?aba=varredura", "O que o setup vasculha"),
                             ("/perguntar", 'name="subcomando" value="buscar"'), ("/configuracoes", "Menu fixo neste aparelho"),
                             ("/", "Modo foco"), ("/", "Ver e decidir"), ("/estudar?aba=revisar", "Fazer simulado intercalado"),
                             ("/estudar?aba=validar", "Glossário"), ("/estudar?aba=leituras", "Registro de leitura"),
                             ("/estudar/aula/0.1", 'data-nota="0.1"')):
            self.assertIn(trecho, self.c.get(rota).text, rota)
        self.assertIn("alan (dono)", self.c.get("/configuracoes").text, "usuários reais do banco")
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "backup"})
        gaveta = self.c.get("/gaveta").text
        self.assertIn('action="/aprovar/', gaveta, "a gaveta traz os formulários de sempre")
        itens = self.c.get("/paleta.json").json()
        self.assertTrue(any(i["ir"] == "/estudar/aula/0.2" for i in itens), "assuntos do mapa na paleta")
        self.assertTrue(any(i.get("bloco") for i in itens), "blocos das camadas na paleta")
        self.assertTrue(any(i["ir"] == "/perguntar" for i in itens))
        with tempfile.TemporaryDirectory() as pasta:
            web_mod.ENTRADA_CENTRAL = Path(pasta)
            arq = {"arquivo": ("apostila.txt", b"conteudo", "text/plain")}
            self.assertEqual(self.c.post("/guardar/enviar", data={"destino": "estudo"}, files=arq).status_code, 403, "sem CSRF")
            r = self.c.post("/guardar/enviar", data={"csrf": self.csrf, "destino": "estudo"}, files=arq)
            self.assertEqual(r.status_code, 200)
            salvos = list(Path(pasta).glob("*-estudo-apostila.txt"))
            self.assertEqual(len(salvos), 1, "o arquivo espera em entrada-central, com o destino no nome")
            self.assertEqual(salvos[0].read_bytes(), b"conteudo")
            r = self.c.post("/guardar/enviar", data={"csrf": self.csrf, "destino": "estudo"},
                            files={"arquivo": ("../../fora.txt", b"x", "text/plain")})
            self.assertTrue(all(p.parent == Path(pasta) for p in Path(pasta).rglob("*")), "nome com ../ não sai da pasta")

    def test_delegar_e_criar_do_prototipo(self):
        self.entrar()
        for rota, trecho in (("/delegar", "Oi, Alan"), ("/delegar?aba=celular", "Fila de pedidos do celular"),
                             ("/criar?aba=aulas", "Pronto para virar aula"), ("/criar?aba=conteudo", "Pipeline de conteúdo"),
                             ("/criar?aba=livros", "Lógica"), ("/criar?aba=comandos", "Receitas da allowlist"),
                             ("/delegar?aba=jornadas", "Pedir o próximo passo")):
            r = self.c.get(rota)
            self.assertEqual(r.status_code, 200, rota)
            self.assertIn(trecho, r.text, rota)
        self.pedir("como está o backup?")
        conversa = self.c.get("/delegar").text
        self.assertIn('<div class="msg eu">como está o backup?</div>', conversa, "a conversa é o histórico real de /prompt")
        self.assertIn("regra fixa", conversa)
        self.assertIn('name="receita" value="fila"', self.c.get("/delegar?aba=celular").text)

    def test_negocios_e_sistemas_do_prototipo(self):
        self.entrar()
        for rota, trecho in (("/negocios?aba=rendas", "Hora mínima"), ("/negocios?aba=empresas", "empresas do Grupo AMtech Digital"),
                             ("/negocios?aba=sites", "Checklist de entrega"), ("/negocios?aba=radar", "Vale a pena revender?"),
                             ("/negocios?aba=investimentos", "classes do ARCA"), ("/negocios?aba=clientes", "Guardar material de cliente"),
                             ("/sistemas?aba=projetos", "Fila e PRs"), ("/sistemas?aba=garimpo", "G2 · do isolamento ao PR"),
                             ("/sistemas?aba=seguranca", "Nota CVSS 3.1"), ("/negocios?aba=camadas", "Filtrar")):
            r = self.c.get(rota)
            self.assertEqual(r.status_code, 200, rota)
            self.assertIn(trecho, r.text, rota)
        self.assertIn('name="receita" value="site"', self.c.get("/negocios?aba=sites").text, "novo site pela allowlist (pede ok)")
        self.assertNotIn("R$ ", self.c.get("/negocios?aba=investimentos").text.split("classes do ARCA", 1)[1].split("</section>", 1)[0],
                         "investimentos sem valor na tela")
        self.assertEqual(self.c.get("/empresas").status_code, 200, "a tela antiga continua no ar")

    def test_setup_do_prototipo(self):
        self.entrar()
        for rota, trecho in (("/setup?aba=hoje", "Modo técnico"), ("/setup?aba=cofre", 'href="/cofre"'), ("/setup?aba=custos", "itens de data/custos.json"),
                             ("/setup?aba=ferramentas", "Instalar o que falta do perfil"), ("/setup?aba=implantacao", "Trilha rápida"),
                             ("/setup?aba=recursos", "Este modelo cabe no meu computador?"), ("/setup?aba=ideias", "Levar para o plano"),
                             ("/setup?aba=requisitos", "Requisitos não funcionais")):
            r = self.c.get(rota)
            self.assertEqual(r.status_code, 200, rota)
            self.assertIn(trecho, r.text, rota)
        so_paradas = self.c.get("/setup?aba=ferramentas&ferr=parada").text
        self.assertIn('href="/setup?aba=ferramentas&amp;ferr=parada" aria-pressed="true"', so_paradas, "filtro na URL")
        self.assertNotIn('<span class="etiqueta ne">conferir</span>', so_paradas, "só as paradas por decisão")
        faltam = self.c.get("/setup?aba=requisitos&req=falta").text.split("Requisitos funcionais", 1)[1].split("Requisitos não funcionais", 1)[0]
        self.assertNotIn("> pronto</td>", faltam)
        self.assertEqual(self.c.get("/setup?aba=xyz&ferr=<script>").status_code, 200, "aba e filtro inválidos caem no padrão")

    def test_leitor_ve_mas_nao_aprova_no_inicio(self):
        self.entrar()
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "backup"})
        self.c.post("/sair", data={"csrf": self.csrf})
        self.entrar("visita")
        inicio = self.c.get("/").text
        self.assertIn("esperando quem pode aprovar", inicio)
        self.assertNotIn('action="/aprovar/', inicio)

    def test_merge_exige_confirmacao(self):
        self.entrar()
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "aprovar", "a_n": "41"})
        aid = re.search(r'action="/aprovar/([0-9a-f]+)"', self.c.get("/aprovar").text).group(1)
        r = self.c.post(f"/aprovar/{aid}", data={"csrf": self.csrf, "acao": "aprovar", "confirmacao": "42"})
        self.assertEqual(r.status_code, 400)
        self.assertFalse(self.registro.exists())

    def test_leitor_nao_aprova_nem_pede(self):
        self.entrar("visita")
        r = self.c.post("/rodar", data={"csrf": self.csrf, "receita": "backup"})
        self.assertEqual(r.status_code, 403)

    def test_recusa_injecao_e_proibidas(self):
        self.entrar()
        for dados in ({"receita": "colher", "a_etapa": '0.1"; touch /tmp/x; "'}, {"receita": "senha"},
                      {"receita": "medir", "a_comando": "id"}, {"receita": "ligar", "opcao": "--qualquer"}):
            r = self.c.post("/rodar", data={"csrf": self.csrf, **dados})
            self.assertEqual(r.status_code, 400, dados)
        self.assertFalse(self.registro.exists())

    def test_proibidas_nao_aparecem(self):
        self.entrar()
        tela = self.c.get("/comandos").text
        for nome in ("senhas-rodar", "cofre-abrir", "medir", "central-usuario"):
            self.assertNotIn(f"<strong>{nome}</strong>", tela)

    def test_cabecalhos_de_seguranca(self):
        r = self.c.get("/login")
        self.assertIn("script-src 'self'", r.headers["content-security-policy"])
        self.assertEqual(r.headers["x-frame-options"], "DENY")
        self.entrar()
        cookie = [h for h in self.c.cookies.jar if h.name == "central_sessao"][0]
        self.assertTrue(cookie.has_nonstandard_attr("HttpOnly"))

    def test_auditoria_integra_depois_do_uso(self):
        self.entrar()
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "agora"})
        self.esperar("agora")
        self.assertIn("Corrente íntegra", self.c.get("/auditoria").text)

    # ------------------------------------------------------------------ prompt
    def pedir(self, texto):
        return self.c.post("/prompt", data={"csrf": self.csrf, "texto": texto}, follow_redirects=False)

    def test_prompt_por_regra_roda_sozinho(self):
        import prompt
        prompt.ia_local_no_ar = lambda: False
        self.entrar()
        r = self.pedir("como está o backup?")
        self.assertEqual(r.status_code, 303)
        self.esperar("validar")
        self.assertIn("validar", self.registro.read_text(encoding="utf-8"))
        tela = self.c.get(r.headers["location"]).text
        self.assertIn("regra fixa", tela)
        self.assertIn("0 tokens", tela)

    def test_prompt_de_acao_espera_clique_e_aprovacao(self):
        import prompt
        prompt.ia_local_no_ar = lambda: False
        self.entrar()
        url = self.pedir("ligar o perfil trabalho").headers["location"]
        time.sleep(0.2)
        self.assertFalse(self.registro.exists(), "ação rodou sem clique")
        self.assertIn("Executar plano", self.c.get(url).text)
        r = self.c.post(url + "/executar", data={"csrf": self.csrf}, follow_redirects=False)
        self.assertEqual(r.status_code, 303)
        self.assertFalse(self.registro.exists(), "pede-ok rodou sem aprovação")
        self.assertIn("ligar", self.c.get("/aprovar").text)
        r = self.c.post(url + "/executar", data={"csrf": self.csrf})
        self.assertEqual(r.status_code, 409, "plano executado duas vezes")

    def test_prompt_com_ia_local_falsa(self):
        import json as _json
        import prompt
        prompt.ia_local_no_ar = lambda: True
        prompt.chamar_ollama = lambda _m: _json.dumps({"passos": [
            {"receita": "senhas-rodar", "campos": {}}, {"receita": "tarefas"}], "resposta": "vou listar as tarefas"})
        self.entrar()
        url = self.pedir("me mostra o que tenho pendente no núcleo por favor").headers["location"]
        tela = self.c.get(url).text
        self.assertIn("IA local", tela)
        self.assertIn("recusado", tela)
        self.c.post(url + "/executar", data={"csrf": self.csrf})
        self.esperar("tarefas")
        chamadas = self.registro.read_text(encoding="utf-8")
        self.assertIn("tarefas", chamadas)
        self.assertNotIn("senhas-rodar", chamadas)

    def test_regra_de_tres(self):
        import json as _json
        import prompt
        prompt.ia_local_no_ar = lambda: True
        prompt.chamar_ollama = lambda _m: _json.dumps({"passos": [{"receita": "tarefas"}], "resposta": ""})
        self.entrar()
        for _ in range(3):
            self.pedir("quais pendências eu tenho mesmo")
        self.assertIn("Virar regra", self.c.get("/").text)

    # ------------------------------------------------------------------ telas de dados
    def test_telas_de_dados_abrem(self):
        self.entrar()
        esperado = {"/roteiro": "O que é seu agora", "/estudo": "Revisões vencidas", "/empresas": "Onda 0",
                    "/servicos": "Ferramentas com tela", "/nucleo": "Tarefas abertas", "/ajuda": "Quanto custa"}
        for url, texto in esperado.items():
            r = self.c.get(url)
            self.assertEqual(r.status_code, 200, url)
            self.assertIn(texto, r.text, url)
            self.assertNotIn("Não consegui montar", r.text, url)

    def test_prototipo_dentro_da_central_isolado(self):
        r = self.c.get("/prototipo/", follow_redirects=False)
        self.assertEqual((r.status_code, r.headers["location"]), (303, "/login"), "a página pede login")
        self.entrar()
        r = self.c.get("/prototipo/")
        self.assertEqual(r.status_code, 200)
        self.assertIn('src="app.js"', r.text)
        csp = r.headers["content-security-policy"]
        self.assertTrue(csp.startswith("sandbox allow-scripts"), "origem opaca: sem cookie da Central")
        self.assertNotIn("allow-same-origin", csp)
        self.assertIn("connect-src 'none'", csp)
        self.assertIn("form-action 'none'", csp)
        self.assertNotIn("unsafe", self.c.get("/").headers["content-security-policy"], "o resto da Central segue sem unsafe")
        self.assertEqual(self.c.get("/prototipo/app.js").headers["content-type"], "text/javascript; charset=utf-8")
        self.assertEqual(self.c.get("/prototipo/fontes/inter-latin-400-normal.woff2").status_code, 200)
        for ruim in ("/prototipo/../../../tools/central/web.py", "/prototipo/%2e%2e/%2e%2e/CLAUDE.md", "/prototipo/nada.js"):
            self.assertEqual(self.c.get(ruim).status_code, 404, ruim)
        self.assertIn('href="/prototipo/"', self.c.get("/menu").text)

    def test_casca_destinos_e_telas_antigas(self):
        import casca
        for d in casca.DESTINOS:
            if d["url"] != "/":
                self.assertEqual(self.c.get(d["url"], follow_redirects=False).status_code, 303, d["url"])
        self.entrar()
        barra = [d["nome"] for d in casca.DESTINOS if d["barra"]]
        self.assertEqual(len(barra), 5, "a barra do celular leva os 5 primeiros destinos")
        for d in casca.DESTINOS:  # os 7 destinos abrem e se acendem no trilho
            r = self.c.get(d["url"])
            self.assertEqual(r.status_code, 200, d["url"])
            self.assertIn(f'<a class="nav" href="{d["url"]}" aria-current="page">', r.text, d["url"])
        for rota, (destino, _) in casca.TELAS_V1.items():  # toda tela antiga continua no ar, dentro do seu destino
            r = self.c.get(rota)
            self.assertEqual(r.status_code, 200, rota)
            self.assertIn(f'<a class="nav" href="{casca.POR_ID[destino]["url"]}" aria-current="page">', r.text, rota)
            self.assertIn(f'href="{rota}"', self.c.get("/menu").text, rota)
        r = self.c.get("/")
        trilho = r.text.split('class="trilho"', 1)[1].split('class="rodape"', 1)[0]
        barra_html = r.text.split('class="barra"', 1)[1].split("</nav>", 1)[0]
        self.assertEqual(trilho.count('<a class="nav"'), 7)
        self.assertEqual(re.findall(r"</svg>([^<]+)</a>", barra_html), barra)
        self.assertIn('placeholder', self.c.get("/delegar").text, "Delegar tem a caixa de pedido")
        self.assertIn("cofre", self.c.get("/menu?q=cofre").text.lower(), "a busca do topo acha telas")

    def test_menu_fixo_por_usuario_e_aparelho(self):
        self.entrar()
        self.assertIn('class="com-menu"', self.c.get("/estudo").text, "ligado por padrão")
        r = self.c.post("/preferencias/menu", data={"menu_fixo": "0", "voltar": "/estudo"}, follow_redirects=False)
        self.assertEqual(r.status_code, 403, "sem CSRF não muda")
        r = self.c.post("/preferencias/menu", data={"csrf": self.csrf, "menu_fixo": "0", "voltar": "/estudo"},
                        follow_redirects=False)
        self.assertEqual((r.status_code, r.headers["location"]), (303, "/estudo"))
        self.assertIn("httponly", r.headers["set-cookie"].lower())
        pagina = self.c.get("/estudo").text
        self.assertIn('class="sem-menu"', pagina)  # a amtech.css esconde trilho e barra com body.sem-menu
        self.assertIn('aria-pressed="false"', pagina)
        self.assertIn('href="/menu"', pagina, "sem menu fixo, o botão Menu continua")
        outro = TestClient(self.c.app, base_url="http://127.0.0.1:8700")  # outro aparelho, mesmo usuário
        pre = re.search(r'name="pre" value="([^"]+)"', outro.get("/login").text).group(1)
        outro.post("/login", data={"usuario": "alan", "senha": SENHA, "pre": pre})
        self.assertIn('class="com-menu"', outro.get("/").text, "a escolha é por aparelho")
        r = self.c.post("/preferencias/menu", data={"csrf": self.csrf, "menu_fixo": "1", "voltar": "//evil.com/x"},
                        follow_redirects=False)
        self.assertEqual(r.headers["location"], "/", "nunca volta para fora da Central")
        self.assertIn('class="com-menu"', self.c.get("/").text)
        con = banco.abrir(self.caminho)
        n = con.execute("SELECT COUNT(*) FROM central_auditoria WHERE acao = 'preferencia.menu'").fetchone()[0]
        con.close()
        self.assertEqual(n, 2)

    def test_roteiro_feito(self):
        self.entrar()
        passo = re.search(r'name="passo" value="([^"]+)"', self.c.get("/roteiro").text).group(1)
        self.assertEqual(self.c.post("/roteiro/feito", data={"csrf": "x", "passo": passo}).status_code, 403)
        r = self.c.post("/roteiro/feito", data={"csrf": self.csrf, "passo": passo}, follow_redirects=False)
        self.assertEqual(r.status_code, 303)
        con = sqlite3.connect(self.caminho)
        self.assertIn((passo,), con.execute("SELECT passo FROM passos_feitos").fetchall())
        con.close()
        self.assertEqual(self.c.post("/roteiro/feito", data={"csrf": self.csrf, "passo": "nao-existe; drop"}).status_code, 400)
        self.c.post("/roteiro/feito", data={"csrf": self.csrf, "passo": "f0"})
        con = sqlite3.connect(self.caminho)
        feitos = {r[0] for r in con.execute("SELECT passo FROM passos_feitos")}
        con.close()
        self.assertIn("diag-pasta", feitos, "marcar a fase f0 marca todos os passos dela")

    def test_nucleo_lembrar_buscar_e_tarefas(self):
        self.entrar()
        self.c.post("/nucleo/lembrar", data={"csrf": self.csrf, "texto": "Kamal na t4g precisa de arm64", "tipo": "licao"})
        self.assertIn("Kamal", self.c.get("/nucleo", params={"q": "kamal arm"}).text)
        self.assertEqual(self.c.post("/nucleo/lembrar", data={"csrf": self.csrf, "texto": "x", "tipo": "root"}).status_code, 400)
        self.c.post("/nucleo/tarefa-nova", data={"csrf": self.csrf, "titulo": "Ligar o HD externo"})
        tela = self.c.get("/nucleo").text
        self.assertIn("Ligar o HD externo", tela)
        tid = re.search(r'name="id" value="(\d+)"', tela).group(1)
        self.c.post("/nucleo/tarefa", data={"csrf": self.csrf, "id": tid})
        self.assertNotIn("Ligar o HD externo", self.c.get("/nucleo").text)
        self.assertIn("nucleo.tarefa-feita", self.c.get("/auditoria").text)

    def test_leitor_nao_muda_o_nucleo(self):
        self.entrar("visita")
        r = self.c.post("/nucleo/tarefa-nova", data={"csrf": self.csrf, "titulo": "x"})
        self.assertEqual(r.status_code, 403)

    # ------------------------------------------------------------------ achados da revisão independente
    def test_aprovacao_nao_se_perde_sem_vaga(self):
        self.entrar()
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "backup"})
        aid = re.search(r'action="/aprovar/([0-9a-f]+)"', self.c.get("/aprovar").text).group(1)
        self.ex.sem_vaga = lambda receitas: "sem vaga agora"
        r = self.c.post(f"/aprovar/{aid}", data={"csrf": self.csrf, "acao": "aprovar"})
        self.assertEqual(r.status_code, 409)
        self.assertIn(f'action="/aprovar/{aid}"', self.c.get("/aprovar").text, "a aprovação deveria continuar pendente")

    def test_plano_nao_se_gasta_sem_vaga(self):
        import prompt
        prompt.ia_local_no_ar = lambda: False
        self.entrar()
        url = self.pedir("lembre que o HD está na gaveta").headers["location"]
        self.ex.sem_vaga = lambda receitas: "sem vaga agora"
        self.assertEqual(self.c.post(url + "/executar", data={"csrf": self.csrf}).status_code, 409)
        self.assertIn("Executar plano", self.c.get(url).text, "o plano deveria continuar disponível")

    def test_aprovacao_reconfere_a_allowlist(self):
        self.entrar()
        self.c.post("/rodar", data={"csrf": self.csrf, "receita": "colher", "a_etapa": "0.2"})
        aid = re.search(r'action="/aprovar/([0-9a-f]+)"', self.c.get("/aprovar").text).group(1)
        con = sqlite3.connect(self.caminho)
        con.execute("UPDATE central_aprovacoes SET args = ? WHERE id = ?", ('["0.3"]', aid))  # argumentos trocados no banco
        con.commit()
        con.close()
        r = self.c.post(f"/aprovar/{aid}", data={"csrf": self.csrf, "acao": "aprovar"})
        self.assertEqual(r.status_code, 409)
        self.assertFalse(self.registro.exists())


if __name__ == "__main__":
    unittest.main()
