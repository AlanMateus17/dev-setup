"""Telas e rotas da Central (FastAPI, HTML gerado aqui, JavaScript só de arquivo estático: a CSP proíbe script inline).

Segurança desde a primeira linha (ADR 0022 e 0023): login, cookie HttpOnly + SameSite=Strict, CSRF em todo POST,
conferência de Host e de Origin, allowlist, aprovação com validade e uso único, auditoria encadeada.
"""
from __future__ import annotations

import asyncio
import hmac
import html
import json
import re
import secrets
from collections import Counter
from datetime import timedelta
from pathlib import Path
from urllib.parse import quote, urlsplit

from fastapi import FastAPI, Request
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

import allowlist
import banco
import casca
import minha
import cofre as cofre_mod
import prompt
import telas
from executor import Executor

COOKIE = "central_sessao"
COOKIE_PRE = "central_pre"
COOKIE_APARELHO = "central_aparelho"  # só identifica o aparelho, para o menu fixo ser por aparelho (ADR 0027)
APARELHO_OK = re.compile(r"[A-Za-z0-9_-]{16,64}")
NIVEL_ORDEM = ("automatico", "avisa", "pede-ok")
ROTULO_NIVEL = {"automatico": "roda direto", "avisa": "roda e avisa", "pede-ok": "pede aprovação",
                "so-terminal": "só no terminal", "proibido": "proibido"}
RAPIDOS = [("agora", None, []), ("professor", "hoje", []), ("fila", None, []), ("tarefas", None, []),
           ("ligado", None, []), ("validar", None, ["--rapido"])]
CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; "
       "frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'")
# Protótipo (docs/central/prototipo) dentro da Central, só para comparar: roda numa origem opaca (sandbox sem allow-same-origin),
# sem cookie, sem rede (connect-src 'none') e sem formulário; o unsafe-eval só existe ali, para o laboratório de JS no Web Worker.
CSP_PROTOTIPO = ("sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none'; "
                 "script-src 'self' 'unsafe-eval'; worker-src blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
                 "font-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'")
PROTOTIPO = Path(__file__).resolve().parents[2] / "docs" / "central" / "prototipo"
# O laboratório de JS roda o seu código num Web Worker: só o arquivo do worker tem unsafe-eval, e nada ali fala com a rede.
CSP_LAB = "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none'"
ENTRADA_CENTRAL = Path.home() / "AMtech" / "entrada-central"  # Guardar material: os arquivos esperam aqui o seu ok no just guardar
LIMITE_ARQUIVO = 25 * 1024 * 1024
TIPOS_PROTOTIPO = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
                   ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"}
e = html.escape
# Templates da casca (ADR 0027): autoescape em .html; as telas migram do HTML em texto para cá aos poucos, desde a A1.
TEMPLATES = Environment(loader=FileSystemLoader(Path(__file__).parent / "templates"), autoescape=select_autoescape(["html"]),
                        trim_blocks=True, lstrip_blocks=True)


def criar_app(raiz: Path, caminho_banco: Path, hosts: set[str] | None = None, executor: Executor | None = None,
              cofre: cofre_mod.Cofre | None = None) -> FastAPI:
    banco.migrar(caminho_banco)
    dados = allowlist.carregar(raiz)
    hosts = {"127.0.0.1", "localhost", *(hosts or set())}
    ex = executor or Executor(raiz, caminho_banco)
    cf = cofre or cofre_mod.Cofre()
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.mount("/static", StaticFiles(directory=Path(__file__).parent / "static"), name="static")

    def con():
        return banco.abrir(caminho_banco)

    # ------------------------------------------------------------------ proteção geral
    @app.middleware("http")
    async def protecao(request: Request, chamar):
        host = (request.headers.get("host") or "").rsplit(":", 1)[0].strip("[]").lower()
        if host not in hosts:
            return Response("Host não permitido.", status_code=400, media_type="text/plain; charset=utf-8")
        if request.method == "POST":
            origem = request.headers.get("origin")
            # host E porta: outro app local (ex.: 127.0.0.1:3000) não conta como a Central; "null" é recusado
            if origem is not None and (origem == "null" or urlsplit(origem).netloc.lower() != (request.headers.get("host") or "").lower()):
                return Response("Origem não permitida.", status_code=403, media_type="text/plain; charset=utf-8")
        resp = await chamar(request)
        caminho = request.url.path
        resp.headers["Content-Security-Policy"] = (CSP_PROTOTIPO if caminho.startswith("/prototipo/")
                                                   else CSP_LAB if caminho == "/static/lab-worker.js" else CSP)
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["Referrer-Policy"] = "same-origin"  # no-referrer faz o navegador mandar Origin: null
        if not request.url.path.startswith("/static"):
            resp.headers["Cache-Control"] = "no-store"
        return resp

    def aparelho_de(request: Request) -> str | None:
        a = request.cookies.get(COOKIE_APARELHO) or ""
        return a if APARELHO_OK.fullmatch(a) else None

    def sessao_de(request: Request) -> dict | None:
        c = con()
        try:
            s = banco.sessao(c, request.cookies.get(COOKIE))
            if s:  # a casca precisa saber onde você está e se o menu fixo está ligado neste aparelho
                s["rota"] = request.url.path
                s["menu_fixo"] = banco.menu_fixo(c, s["usuario_id"], aparelho_de(request))
            return s
        finally:
            c.close()

    async def form_com_csrf(request: Request, s: dict):
        form = await request.form()
        if not hmac.compare_digest(str(form.get("csrf", "")), s["csrf"]):
            raise PermissionError("Formulário expirado ou de outra página. Recarregue e tente de novo.")
        return form

    def ir(url: str) -> RedirectResponse:
        return RedirectResponse(url, status_code=303)

    def erro(s: dict | None, msg: str, status: int = 400) -> HTMLResponse:
        return HTMLResponse(pagina("Não deu certo", f'<p class="erro">{e(msg)}</p><p><a href="/">Voltar ao Início</a></p>', s),
                            status_code=status)

    # ------------------------------------------------------------------ login
    @app.get("/login")
    async def login_tela(request: Request):
        pre = secrets.token_urlsafe(16)
        resp = HTMLResponse(pagina("Entrar", tela_login(pre), None))
        resp.set_cookie(COOKIE_PRE, pre, httponly=True, samesite="strict", secure=request.url.scheme == "https", max_age=900)
        return resp

    @app.post("/login")
    async def login(request: Request):
        form = await request.form()
        pre = request.cookies.get(COOKIE_PRE, "")
        if not pre or not hmac.compare_digest(str(form.get("pre", "")), pre):
            return ir("/login")
        nome, senha = str(form.get("usuario", ""))[:60], str(form.get("senha", ""))[:200]
        ip = request.client.host if request.client else ""
        c = con()
        try:
            u = banco.autenticar(c, nome, senha)
            if not u:
                banco.auditar(c, "login.falha", alvo=nome, resultado=ip)
                novo = secrets.token_urlsafe(16)
                resp = HTMLResponse(pagina("Entrar", tela_login(novo, "Usuário ou senha incorretos (ou bloqueado por 15 min)."), None),
                                    status_code=401)
                resp.set_cookie(COOKIE_PRE, novo, httponly=True, samesite="strict", secure=request.url.scheme == "https", max_age=900)
                return resp
            token, _ = banco.criar_sessao(c, u, ip)
            banco.auditar(c, "login.ok", organizacao_id=u["organizacao_id"], usuario_id=u["id"], resultado=ip)
        finally:
            c.close()
        resp = ir("/")
        resp.set_cookie(COOKIE, token, httponly=True, samesite="strict", secure=request.url.scheme == "https",
                        max_age=int(banco.SESSAO_MAXIMA.total_seconds()))
        resp.delete_cookie(COOKIE_PRE)
        return resp

    @app.post("/sair")
    async def sair(request: Request):
        s = sessao_de(request)
        if s:
            try:
                await form_com_csrf(request, s)
            except PermissionError as err:
                return erro(s, str(err), 403)
            c = con()
            try:
                cf.trancar(request.cookies.get(COOKIE, ""))
                banco.encerrar_sessao(c, request.cookies.get(COOKIE, ""))
                banco.auditar(c, "logout", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"])
            finally:
                c.close()
        resp = ir("/login")
        resp.delete_cookie(COOKIE)
        return resp

    # ------------------------------------------------------------------ telas
    def com_receita(a) -> dict:
        """Linha de aprovação pronta para o template: a receita, os argumentos e as datas já em texto."""
        x = dict(a)
        x["args"] = json.loads(a["args"])
        x["args_texto"] = " ".join(x["args"])
        x["criado_txt"] = data(a["criado"])
        x["r"] = dados["receitas"].get(a["receita"], {})
        return x

    def pendentes(c, org: int):
        banco.expirar_aprovacoes(c)
        return c.execute("SELECT * FROM central_aprovacoes WHERE organizacao_id = ? AND estado = 'pendente' ORDER BY criado",
                         (org,)).fetchall()

    def pode(s: dict, nivel: str) -> bool:
        c = con()
        try:
            p = banco.papel(c, s["papel"])
        finally:
            c.close()
        return NIVEL_ORDEM.index(nivel) <= NIVEL_ORDEM.index(p["nivel_max"])

    @app.get("/")
    async def hoje(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            pend = pendentes(c, s["organizacao_id"])
            sugestoes = sugestoes_regra(c, s["organizacao_id"])
            esperando = [x for x in c.execute(
                "SELECT id, texto, plano FROM central_prompts WHERE organizacao_id = ? AND executado IS NULL AND criado >= ? "
                "ORDER BY criado DESC LIMIT 10", (s["organizacao_id"], banco._iso(banco.agora() - timedelta(hours=24)))).fetchall()
                if any(not p.get("erro") for p in json.loads(x["plano"]).get("passos", []))][:3]
            pode_aprovar = bool(banco.papel(c, s["papel"])["pode_aprovar"])
        finally:
            c.close()
        # Início do protótipo (fase B1), com dado real: catálogo de data/*.json e progresso do nucleo.db
        cat = minha.catalogo()
        cont = sem = None
        try:
            nc = telas.nuc.abrir()
            try:
                cont, sem = minha.continuar(nc, cat), minha.semana(nc)
            finally:
                nc.close()
        except Exception:  # noqa: BLE001  o Início abre mesmo sem o nucleo.db; os blocos dizem "sem dados ainda"
            pass
        hora = banco.agora().hour
        return HTMLResponse(tela(
            "inicio.html", "Início", s, len(pend), pend=[com_receita(a) for a in pend], esperando=esperando, sugestoes=sugestoes,
            pode_aprovar=pode_aprovar, n_decidir=len(pend) + len(esperando) + len(sugestoes), cont=cont, semana=sem,
            saudacao="Bom dia" if hora < 12 else "Boa tarde" if hora < 18 else "Boa noite", nome=s["nome"].capitalize(),
            chips=CHIPS_INICIO, onda0=[o for o in cat["ofertas"] if o["onda"] == 0], estagios=ESTAGIOS))

    @app.get("/comandos")
    async def comandos(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            n_pend = len(pendentes(c, s["organizacao_id"]))
        finally:
            c.close()
        corpo = ['<p class="calmo">Só aparece o que está em <code>data/central.json</code>. '
                 'Os valores são conferidos de novo no servidor antes de rodar.</p>']
        for area, itens in allowlist.visiveis(dados).items():
            corpo.append(f'<section><h2>{e(dados["areas"].get(area, area))}</h2>')
            for nome, r in sorted(itens):
                corpo.append(cartao_receita(s["csrf"], dados, nome, r))
            corpo.append('</section>')
        return HTMLResponse(pagina("Comandos", "".join(corpo), s, n_pend))

    @app.post("/rodar")
    async def rodar(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        receita = str(form.get("receita", ""))
        sub = str(form.get("subcomando", "")) or None
        campos = {k[2:]: str(v) for k, v in form.multi_items() if k.startswith("a_")}
        campos.update({k: str(v) for k, v in form.multi_items() if k.startswith("sub_")})
        opcoes = [str(v) for k, v in form.multi_items() if k == "opcao"]
        c = con()
        try:
            try:
                args, nivel = allowlist.montar(dados, receita, campos, opcoes, sub)
            except allowlist.ErroAllowlist as err:
                banco.auditar(c, "receita.recusada", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                              alvo=receita, resultado=str(err))
                return erro(s, f"Recusado: {err}")
            if not pode(s, nivel):
                banco.auditar(c, "receita.sem-permissao", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                              alvo=receita, nivel=nivel)
                return erro(s, "O seu papel não permite isso.", 403)
            if nivel == "pede-ok":
                id_ = banco.criar_aprovacao(c, s["organizacao_id"], receita, args, s["usuario_id"], "web",
                                            dados.get("aprovacao", {}).get("validade_min", 30),
                                            {"campos": campos, "opcoes": opcoes, "subcomando": sub})
                banco.auditar(c, "aprovacao.pedida", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                              alvo=f"{id_} {receita} {json.dumps(args, ensure_ascii=False)}", nivel=nivel)
                return ir("/aprovar")
        finally:
            c.close()
        return iniciar(s, receita, args, nivel, "web")

    def iniciar(s: dict, receita: str, args: list[str], nivel: str, origem: str):
        r = dados["receitas"][receita]
        try:
            id_ = ex.iniciar(receita, args, nivel=nivel, organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                             origem=origem, timeout=int(r.get("timeout", 900)), python=r.get("python"))
        except RuntimeError as err:
            return erro(s, str(err), 409)
        return ir(f"/execucao/{id_}")

    # ------------------------------------------------------------------ pedido em português (prompt)
    @app.post("/prompt")
    async def pedido(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        texto = " ".join(str(form.get("texto") or form.get("chip") or "").split())[:1000]  # chip: atalho do Início
        if not texto:
            return ir("/")
        plano = await run_in_threadpool(prompt.planejar, dados, texto)
        id_ = secrets.token_urlsafe(9)
        c = con()
        try:
            c.execute("INSERT INTO central_prompts (id, organizacao_id, usuario_id, texto, origem, plano, tokens, criado) "
                      "VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (id_, s["organizacao_id"], s["usuario_id"], texto, plano.origem,
                                                         plano.para_json(), plano.tokens, banco._iso(banco.agora())))
            banco.auditar(c, "prompt", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"], alvo=texto[:200],
                          resultado=f"{plano.origem}; {len(plano.validos)} passo(s); ~{plano.tokens} tokens")
        finally:
            c.close()
        if plano.roda_sozinho:
            executar_plano(s, id_)
        return ir(f"/prompt/{id_}")

    def executar_plano(s: dict, id_: str) -> str | None:
        """Roda o plano guardado uma vez só: confere a allowlist de novo, roda o que pode e manda o resto para aprovação."""
        c = con()
        try:
            linha = c.execute("SELECT plano, executado FROM central_prompts WHERE id = ? AND organizacao_id = ?",
                              (id_, s["organizacao_id"])).fetchone()
        finally:
            c.close()
        if not linha:
            return "Pedido não encontrado."
        if linha["executado"]:
            return "Esse plano já foi executado."
        passos = prompt.validar(dados, [prompt.Passo(p["receita"], p.get("subcomando"), p.get("campos", {}), p.get("opcoes", []))
                                        for p in json.loads(linha["plano"])["passos"] if not p.get("erro")])
        problema = ex.sem_vaga([p.receita for p in passos if not p.erro and p.nivel in ("automatico", "avisa")])
        if problema:
            return problema
        c = con()
        try:
            marcado = c.execute("UPDATE central_prompts SET executado = ? WHERE id = ? AND organizacao_id = ? AND executado IS NULL",
                                (banco._iso(banco.agora()), id_, s["organizacao_id"])).rowcount
        finally:
            c.close()
        if marcado != 1:
            return "Esse plano já foi executado."
        feitos = []
        for p in passos:
            if p.erro:
                feitos.append({"rotulo": p.receita, "erro": p.erro})
                continue
            if not pode(s, p.nivel):
                feitos.append({"rotulo": p.rotulo(), "erro": "o seu papel não permite"})
                continue
            if p.nivel == "pede-ok":
                c = con()
                try:
                    aid = banco.criar_aprovacao(c, s["organizacao_id"], p.receita, p.args, s["usuario_id"], "prompt",
                                                dados.get("aprovacao", {}).get("validade_min", 30),
                                                {"campos": p.campos, "opcoes": p.opcoes, "subcomando": p.subcomando})
                    banco.auditar(c, "aprovacao.pedida", origem="prompt", organizacao_id=s["organizacao_id"],
                                  usuario_id=s["usuario_id"], alvo=f"{aid} {p.rotulo()}", nivel="pede-ok")
                finally:
                    c.close()
                feitos.append({"rotulo": p.rotulo(), "aprovacao": aid})
                continue
            r = dados["receitas"][p.receita]
            try:
                eid = ex.iniciar(p.receita, p.args, nivel=p.nivel, organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                                 origem="prompt", timeout=int(r.get("timeout", 900)), python=r.get("python"))
                feitos.append({"rotulo": p.rotulo(), "execucao": eid})
            except RuntimeError as err:
                feitos.append({"rotulo": p.rotulo(), "erro": str(err)})
        c = con()
        try:
            c.execute("UPDATE central_prompts SET execucoes = ? WHERE id = ?", (json.dumps(feitos, ensure_ascii=False), id_))
        finally:
            c.close()
        return None

    @app.post("/prompt/{id_}/executar")
    async def executar(request: Request, id_: str):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        try:
            await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        problema = executar_plano(s, id_)
        return erro(s, problema, 409) if problema else ir(f"/prompt/{id_}")

    @app.get("/prompt/{id_}")
    async def ver_pedido(request: Request, id_: str):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            x = c.execute("SELECT * FROM central_prompts WHERE id = ? AND organizacao_id = ?", (id_, s["organizacao_id"])).fetchone()
            n_pend = len(pendentes(c, s["organizacao_id"]))
            estados = {}
            if x:
                for f in json.loads(x["execucoes"]):
                    if f.get("execucao"):
                        y = c.execute("SELECT fim, codigo, saida FROM central_execucoes WHERE id = ?", (f["execucao"],)).fetchone()
                        estados[f["execucao"]] = y
        finally:
            c.close()
        if not x:
            return erro(s, "Pedido não encontrado.", 404)
        return HTMLResponse(pagina("Pedido", tela_pedido(s["csrf"], x, estados), s, n_pend))

    # ------------------------------------------------------------------ telas de dados (roteiro, estudo, empresas, serviços, núcleo)
    def tela_simples(request: Request, titulo: str, gerar):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            n_pend = len(pendentes(c, s["organizacao_id"]))
        finally:
            c.close()
        try:
            corpo = gerar(s)
        except Exception as err:  # noqa: BLE001  a tela mostra o problema em vez de cair
            corpo = f'<p class="erro">Não consegui montar esta tela: {e(type(err).__name__)}: {e(str(err))[:200]}</p>'
        return HTMLResponse(pagina(titulo, corpo, s, n_pend))

    @app.get("/roteiro")
    async def tela_roteiro(request: Request, empresa: str = ""):
        emp = empresa if re.fullmatch(r"[a-z]{2,20}", empresa or "") else None
        return await run_in_threadpool(tela_simples, request, "Roteiro", lambda s: telas.roteiro(s["csrf"], emp))

    @app.get("/estudo")
    async def tela_estudo(request: Request):
        return await run_in_threadpool(tela_simples, request, "Estudo", lambda s: telas.estudo(s["csrf"], dados, cartao_receita))

    @app.get("/empresas")
    async def tela_empresas(request: Request):
        return await run_in_threadpool(tela_simples, request, "Empresas e rendas", lambda s: telas.empresas(s["csrf"]))

    @app.get("/servicos")
    async def tela_servicos(request: Request):
        return await run_in_threadpool(tela_simples, request, "Serviços", lambda s: telas.servicos(s["csrf"], dados, cartao_receita))

    @app.get("/nucleo")
    async def tela_nucleo(request: Request, q: str = ""):
        return await run_in_threadpool(tela_simples, request, "Núcleo", lambda s: telas.nucleo(s["csrf"], q[:120]))

    @app.get("/ajuda")
    async def tela_ajuda(request: Request):
        return tela_simples(request, "Ajuda", lambda s: telas.AJUDA)

    # ------------------------------------------------------------------ casca (ADR 0027, fase A1): destinos, menu e menu fixo
    def hub(destino: dict):
        def gerar(s: dict) -> str:
            if destino["id"] == "delegar":
                c = con()
                try:
                    recentes = c.execute("SELECT id, texto, origem, tokens, criado FROM central_prompts WHERE organizacao_id = ? "
                                         "ORDER BY criado DESC LIMIT 10", (s["organizacao_id"],)).fetchall()
                finally:
                    c.close()
                return tela_destino(destino, caixa_pedido(s["csrf"], recentes))
            return tela_destino(destino)

        async def rota(request: Request):
            return await run_in_threadpool(tela_simples, request, destino["nome"], gerar)
        return rota

    # ------------------------------------------------------------------ Estudar (fase B2): a tela do protótipo, com dado real
    def com_nucleo(funcao, padrao):
        try:
            nc = telas.nuc.abrir()
            try:
                return funcao(nc)
            finally:
                nc.close()
        except Exception:  # noqa: BLE001  sem nucleo.db a tela abre e diz "sem dados ainda"
            return padrao

    def tela_estudar(request: Request, modelo: str, titulo: str, montar):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            n = len(pendentes(c, s["organizacao_id"]))
        finally:
            c.close()
        cat = minha.catalogo()
        est = com_nucleo(lambda nc: minha.estudo(nc, cat), None) or minha.estudo(None, cat)
        ctx = montar(s, cat, est)
        if ctx is None:
            return erro(s, "Não encontrei isso no mapa de estudo.", 404)
        return HTMLResponse(tela(modelo, titulo, s, n, cat=cat, est=est, rx=Rx(s["csrf"], dados), nome_trilha=minha.nome_trilha, **ctx))

    @app.get("/estudar")
    async def estudar(request: Request, aba: str = "hoje", tipo: str = "todos", filtro: str = ""):
        def montar(s, cat, est):
            t = minha.tela_de(cat, "estudar")
            lista = minha.abas(t, ABAS_ESTUDAR)
            aba_ = minha.aba_valida(lista, aba)
            tipo_ = tipo if tipo in ("todos", "video", "artigo", "lab") else "todos"
            a = est["assuntos"].get(est["atual"]) if est["atual"] else None
            return {"t": t, "lista_abas": lista, "aba": aba_, "contagem": minha.contagem(t["elementos"]), "tipo": tipo_,
                    "itens": minha.conteudos(cat, est, tipo_), "modulo": minha.modulo_de(cat, a["id"]) if a else None,
                    "checagens": CHECAGENS, "meta": minha.META_SEMANAL_H, "filtro": filtro[:60],
                    "camadas": minha.camadas_da_tela(cat, t, filtro[:60]), "jornadas": minha.jornadas_da_tela(cat, t),
                    "semana": com_nucleo(minha.semana, None)}
        return await run_in_threadpool(tela_estudar, request, "estudar.html", "Estudar", montar)

    @app.get("/estudar/trilha/{tid}")
    async def estudar_trilha(request: Request, tid: str):
        def montar(s, cat, est):
            tr = next((x for x in est["trilhas"] if x["id"] == tid), None)
            return {"tr": tr} if tr else None
        return await run_in_threadpool(tela_estudar, request, "estudar_trilha.html", "Trilha", montar)

    @app.get("/estudar/aula/{aid}")
    async def estudar_aula(request: Request, aid: str, passo: int = 0):
        def montar(s, cat, est):
            a = est["assuntos"].get(aid)
            if not a:
                return None
            m = minha.modulo_de(cat, aid)
            n = max(0, min(passo, len(minha.PASSOS) - 1))
            feito_ate = len(minha.PASSOS) if a["nivel"] >= 3 else 5 if a["nivel"] >= 2 else 3 if a["nivel"] >= 1 else 0
            labs = [l for l in cat["laboratorios"] if aid in l["assuntos"]]
            return {"a": a, "m": m, "passo": n, "passos": minha.PASSOS, "feito_ate": feito_ate, "labs": labs,
                    "docs": cat["docs"].get(aid, []), "total_min": sum(x[1] for x in minha.PASSOS)}
        return await run_in_threadpool(tela_estudar, request, "estudar_aula.html", aid, montar)

    @app.get("/estudar/lab/{lid}")
    async def estudar_lab(request: Request, lid: str):
        def montar(s, cat, est):
            lab = next((x for x in cat["laboratorios"] if x["id"] == lid), None)
            return {"l": lab, "m": minha.modulo_de(cat, lab["assuntos"][0]) if lab and lab["assuntos"] else None} if lab else None
        return await run_in_threadpool(tela_estudar, request, "estudar_lab.html", "Laboratório", montar)

    # ------------------------------------------------------------------ destinos do protótipo (fases P2 a P4), com dado real
    def montar_delegar(s, c, cat):
        conversa = []
        for x in c.execute("SELECT id, texto, origem, plano, tokens, criado, executado FROM central_prompts WHERE organizacao_id = ? "
                           "ORDER BY criado DESC LIMIT 8", (s["organizacao_id"],)).fetchall()[::-1]:
            plano = json.loads(x["plano"])
            conversa.append({"id": x["id"], "texto": x["texto"], "degrau": ORIGEM.get(x["origem"], (x["origem"], ""))[0],
                             "custo": ORIGEM.get(x["origem"], ("", ""))[1], "cor": COR_ORIGEM.get(x["origem"], "ne"),
                             "resposta": plano.get("resposta", ""), "passos": len(plano.get("passos", [])), "executado": x["executado"]})
        return {"conversa": conversa, "chips": CHIPS_DELEGAR}

    def montar_criar(s, c, cat):
        com_aula = [a for tr in cat["trilhas"] for a in tr["assuntos"] if a["escrito"]]
        return {"com_aula": com_aula}

    def montar_negocios(s, c, cat):
        return {"ofertas": cat["ofertas"]}

    PAGINAS_DESTINO = {"delegar": ([("conversa", "Conversa"), ("celular", "Celular e contexto")], montar_delegar),
                       "negocios": ([("rendas", "Rendas"), ("empresas", "Empresas"), ("sites", "Sites de clientes"), ("radar", "Radar de revenda"),
                                     ("investimentos", "Investimentos"), ("clientes", "Clientes")], montar_negocios),
                       "sistemas": ([("projetos", "Projetos"), ("garimpo", "Garimpo"), ("seguranca", "Segurança")], lambda s, c, cat: {}),
                       "criar": ([("aulas", "Aulas"), ("conteudo", "Conteúdo"), ("livros", "Livros")], montar_criar)}

    def pagina_destino(d: dict):
        abas_proprias, montar = PAGINAS_DESTINO[d["id"]]

        def gerar(request: Request, aba: str, filtro: str):
            s = sessao_de(request)
            if not s:
                return ir("/login")
            cat = minha.catalogo()
            t_ = minha.tela_de(cat, d["id"])
            lista = minha.abas(t_, abas_proprias)
            c = con()
            try:
                n = len(pendentes(c, s["organizacao_id"]))
                ctx = montar(s, c, cat)
            finally:
                c.close()
            return HTMLResponse(tela(f"{d['id']}.html", d["nome"], s, n, cat=cat, t=t_, lista_abas=lista, aba=minha.aba_valida(lista, aba),
                                     contagem=minha.contagem(t_["elementos"]), rx=Rx(s["csrf"], dados), filtro=filtro[:60],
                                     camadas=minha.camadas_da_tela(cat, t_, filtro[:60]), jornadas=minha.jornadas_da_tela(cat, t_), **ctx))

        async def rota(request: Request, aba: str = "", filtro: str = ""):
            return await run_in_threadpool(gerar, request, aba, filtro)
        return rota

    for d in casca.DESTINOS:
        if d["url"] not in ("/", "/estudar"):
            app.add_api_route(d["url"], pagina_destino(d) if d["id"] in PAGINAS_DESTINO else hub(d), methods=["GET"], include_in_schema=False)

    # ------------------------------------------------------------------ páginas transversais do protótipo (fase P1)
    def tela_transversal(request: Request, modelo: str, titulo: str, montar):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            n = len(pendentes(c, s["organizacao_id"]))
            ctx = montar(s, c)
        finally:
            c.close()
        tv = next((x for x in minha.catalogo()["transversais"] if x["id"] == modelo.removesuffix(".html")), None)
        return HTMLResponse(tela(modelo, titulo, s, n, cat=minha.catalogo(), rx=Rx(s["csrf"], dados), tv=tv,
                                 contagem=minha.contagem(tv["elementos"]) if tv else None, **ctx))

    @app.get("/guardar")
    async def guardar(request: Request, aba: str = "guardar"):
        mat = json.loads((raiz / "data" / "materiais.json").read_text(encoding="utf-8"))
        def montar(s, c):
            recebidos = sorted(ENTRADA_CENTRAL.glob("*"))[-20:] if ENTRADA_CENTRAL.is_dir() else []
            return {"aba": "varredura" if aba == "varredura" else "guardar", "mat": mat,
                    "destinos_mat": sorted(mat["destinos"], key=lambda d: d["ordem"]),
                    "recebidos": [{"nome": x.name, "kb": max(1, x.stat().st_size // 1024)} for x in recebidos],
                    "sinais": {d["id"]: d["sinais"] for d in mat["destinos"]}}
        return await run_in_threadpool(tela_transversal, request, "guardar.html", "Guardar material", montar)

    @app.post("/guardar/enviar")
    async def guardar_enviar(request: Request):
        """Recebe os arquivos escolhidos no Guardar e deixa em ~/AMtech/entrada-central; mover para o destino é com o just guardar."""
        s = sessao_de(request)
        if not s:
            return JSONResponse({"erro": "Entre de novo."}, status_code=401)
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return JSONResponse({"erro": str(err)}, status_code=403)
        if not pode(s, "avisa"):
            return JSONResponse({"erro": "Seu papel não pode guardar material."}, status_code=403)
        ENTRADA_CENTRAL.mkdir(parents=True, exist_ok=True)
        salvos = []
        for item, destino in zip(form.getlist("arquivo"), form.getlist("destino")):
            nome = re.sub(r"[^\w.\- ]+", "_", Path(getattr(item, "filename", "") or "arquivo").name).strip()[:120] or "arquivo"
            conteudo = await item.read(LIMITE_ARQUIVO + 1)
            if len(conteudo) > LIMITE_ARQUIVO:
                return JSONResponse({"erro": f"{nome}: maior que 25 MB."}, status_code=413)
            dest = re.sub(r"[^a-z-]", "", str(destino))[:20] or "sem-destino"
            alvo = ENTRADA_CENTRAL / f"{banco.agora():%Y%m%d-%H%M%S}-{dest}-{nome}"
            alvo.write_bytes(conteudo)
            salvos.append(alvo.name)
        c = con()
        try:
            banco.auditar(c, "guardar.recebido", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                          resultado=f"{len(salvos)} arquivo(s) em entrada-central")
        finally:
            c.close()
        return JSONResponse({"ok": True, "salvos": salvos})

    @app.get("/perguntar")
    async def perguntar(request: Request):
        return await run_in_threadpool(tela_transversal, request, "perguntar.html", "Perguntar", lambda s, c: {})

    @app.get("/configuracoes")
    async def configuracoes(request: Request):
        def montar(s, c):
            usuarios = [dict(r) for r in c.execute(
                "SELECT nome, papel, ativo FROM central_usuarios WHERE organizacao_id = ? ORDER BY nome",
                (s["organizacao_id"],))]
            sessoes = c.execute("SELECT COUNT(*) FROM central_sessoes WHERE usuario_id = ?", (s["usuario_id"],)).fetchone()[0]
            return {"usuarios": usuarios, "sessoes": sessoes}
        return await run_in_threadpool(tela_transversal, request, "configuracoes.html", "Configurações", montar)

    @app.get("/gaveta")
    async def gaveta(request: Request):
        """O conteúdo da gaveta "Para você decidir" (pedido pelo central.js): as mesmas decisões do Início, com os mesmos formulários."""
        s = sessao_de(request)
        if not s:
            return Response("", status_code=401)
        c = con()
        try:
            pend = pendentes(c, s["organizacao_id"])
            pode_aprovar = bool(banco.papel(c, s["papel"])["pode_aprovar"])
        finally:
            c.close()
        return HTMLResponse(TEMPLATES.get_template("_gaveta.html").render(
            s=s, pend=[com_receita(a) for a in pend], pode_aprovar=pode_aprovar, voltar=s["rota"]))

    @app.get("/paleta.json")
    async def paleta(request: Request):
        """O que a paleta Ctrl+K procura, como no protótipo: telas, páginas, assuntos do mapa e blocos das camadas."""
        s = sessao_de(request)
        if not s:
            return JSONResponse([], status_code=401)
        cat = minha.catalogo()
        itens = [{"rot": d["nome"], "dica": "tela", "ir": d["url"], "ic": d["icone"]} for d in casca.DESTINOS]
        itens += [{"rot": r, "dica": "página", "ir": u, "ic": i} for r, u, i in PAGINAS_PALETA]
        camada = {c_["id"]: c_["titulo"] for c_ in cat["camadas"]}
        tela_da_camada = {cid: t_["id"] for t_ in cat["telas"] for cid in t_["camadas"]}
        for tr in cat["trilhas"]:
            for a in tr["assuntos"]:
                itens.append({"rot": f"{a['id']} · {a['titulo']}", "dica": minha.nome_trilha(tr["id"]), "ir": f"/estudar/aula/{a['id']}", "ic": "book"})
        for b in cat["blocos"]:
            t_ = tela_da_camada.get(b["camada"])
            if t_:
                itens.append({"rot": b["rotulo"], "dica": camada.get(b["camada"], ""), "bloco": True,
                              "ir": f"{'/' if t_ == 'inicio' else '/' + t_}?aba=camadas&filtro={quote(b['rotulo'])}", "ic": "layers"})
        return JSONResponse(itens)

    @app.get("/prototipo")
    async def prototipo_raiz():
        return ir("/prototipo/")

    @app.get("/prototipo/{arquivo:path}")
    async def prototipo(request: Request, arquivo: str = ""):
        """O protótipo como ele é, com dados simulados. A página pede login; CSS, JS e fontes são os mesmos do repositório público
        e vão sem cookie, porque a página roda em origem opaca (sandbox)."""
        arquivo = arquivo or "index.html"
        alvo = (PROTOTIPO / arquivo).resolve()
        if PROTOTIPO not in alvo.parents or not alvo.is_file() or alvo.suffix not in TIPOS_PROTOTIPO:
            return Response("Não encontrado.", status_code=404, media_type="text/plain; charset=utf-8")
        if alvo.suffix == ".html" and not sessao_de(request):
            return ir("/login")
        resp = Response(alvo.read_bytes(), media_type=TIPOS_PROTOTIPO[alvo.suffix])
        if alvo.suffix == ".woff2":  # fonte pública (OFL) pedida da origem opaca: o navegador exige CORS
            resp.headers["Access-Control-Allow-Origin"] = "*"
        return resp

    @app.get("/menu")
    async def tela_menu(request: Request, q: str = ""):
        return tela_simples(request, "Procurar: " + q[:60] if q.strip() else "Menu",
                            lambda s: tela_menu_completo(q, dados["receitas"]))

    @app.post("/preferencias/menu")
    async def preferencia_menu(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        ligado = form.get("menu_fixo") == "1"
        voltar = str(form.get("voltar", "/"))
        if not re.fullmatch(r"/[A-Za-z0-9/_-]{0,80}", voltar) or voltar.startswith("//"):
            voltar = "/"  # nunca volta para fora da Central
        aparelho = aparelho_de(request) or secrets.token_urlsafe(24)
        c = con()
        try:
            banco.definir_menu_fixo(c, s["usuario_id"], aparelho, ligado)
            banco.auditar(c, "preferencia.menu", organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"],
                          resultado="ligado" if ligado else "desligado")
        finally:
            c.close()
        resp = ir(voltar)
        resp.set_cookie(COOKIE_APARELHO, aparelho, max_age=400 * 86400, httponly=True, samesite="strict",
                        secure=request.url.scheme == "https")
        return resp

    # ------------------------------------------------------------------ cofre (ADR 0025): ver e copiar do .kdbx, sem guardar nada
    def no_notebook(request: Request) -> bool:
        return (request.headers.get("host") or "").rsplit(":", 1)[0].strip("[]").lower() in ("127.0.0.1", "localhost")

    def so_dono(request: Request):
        s = sessao_de(request)
        if not s:
            return None, ir("/login")
        if s["papel"] != "dono":
            return s, erro(s, "Só o dono abre o cofre.", 403)
        return s, None

    def auditar_cofre(s: dict, acao: str, alvo: str = "", resultado: str = "") -> None:
        c = con()
        try:
            banco.auditar(c, acao, organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"], alvo=alvo[:200],
                          resultado=resultado[:60], nivel="avisa")
        finally:
            c.close()

    @app.get("/cofre")
    async def tela_cofre(request: Request, q: str = "", aba: str = ""):
        s, resp = so_dono(request)
        if resp:
            return resp
        token = request.cookies.get(COOKIE, "")
        motivo = cf.indisponivel()
        if aba == "guardar":
            itens = await run_in_threadpool(cf.o_que_guardar, token)
            corpo = abas_cofre("guardar") + tela_cofre_guardar(itens, cf.aberto(token))
        elif motivo:
            corpo = abas_cofre("") + f'<p class="erro">{e(motivo)}</p>'
        elif not cf.aberto(token):
            corpo = abas_cofre("") + tela_cofre_trancado(s["csrf"], cf.bloqueado_por(), no_notebook(request))
        else:
            lista = await run_in_threadpool(cf.entradas, token, q[:80])
            corpo = abas_cofre("") + tela_cofre_lista(s["csrf"], q[:80], lista, cf.minutos_restantes(token), cf.caminho())
        return HTMLResponse(pagina("Cofre", corpo, s))

    @app.post("/cofre/abrir")
    async def cofre_abrir(request: Request):
        s, resp = so_dono(request)
        if resp:
            return resp
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        minutos = str(form.get("minutos", "15"))
        try:
            await run_in_threadpool(cf.abrir, request.cookies.get(COOKIE, ""), str(form.get("mestre", ""))[:400],
                                    int(minutos) if minutos.isdigit() else 0)
        except ValueError as err:
            auditar_cofre(s, "cofre.abrir", resultado="recusado")
            return HTMLResponse(pagina("Cofre", f'<p class="erro">{e(str(err))}</p>'
                                       + tela_cofre_trancado(s["csrf"], cf.bloqueado_por(), no_notebook(request)), s), status_code=401)
        auditar_cofre(s, "cofre.abrir", resultado=f"{minutos} min" + ("" if no_notebook(request) else " (celular)"))
        return ir("/cofre")

    @app.post("/cofre/trancar")
    async def cofre_trancar(request: Request):
        s, resp = so_dono(request)
        if resp:
            return resp
        try:
            await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        cf.trancar(request.cookies.get(COOKIE, ""))
        auditar_cofre(s, "cofre.trancar")
        return ir("/cofre")

    @app.get("/cofre/ver")
    async def cofre_ver(request: Request):
        s, resp = so_dono(request)
        if resp:
            return resp
        token = request.cookies.get(COOKIE, "")
        nome = request.query_params.get("e", "")[:300]
        if not cf.aberto(token):
            return ir("/cofre")
        try:
            d = await run_in_threadpool(cf.detalhe, token, nome)
        except (KeyError, PermissionError) as err:
            return erro(s, str(err).strip("'"), 404)
        return HTMLResponse(pagina(nome.rsplit("/", 1)[-1] or "Entrada", tela_cofre_entrada(s["csrf"], d, no_notebook(request)), s))

    @app.post("/cofre/revelar")
    async def cofre_revelar(request: Request):
        s = sessao_de(request)
        if not s or s["papel"] != "dono":
            return JSONResponse({"erro": "Sem permissão."}, status_code=403)
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return JSONResponse({"erro": str(err)}, status_code=403)
        token = request.cookies.get(COOKIE, "")
        nome, campo = str(form.get("e", ""))[:300], str(form.get("campo", ""))
        if not cf.aberto(token):
            return JSONResponse({"erro": "O cofre trancou. Recarregue a página e desbloqueie de novo."}, status_code=401)
        if not no_notebook(request) and not cf.confirmar(token, str(form.get("mestre", ""))[:400]):
            auditar_cofre(s, "cofre.revelar", alvo=nome, resultado=f"{campo}: senha mestra errada (celular)")
            return JSONResponse({"erro": "Senha mestra errada."}, status_code=401)
        try:
            valor = await run_in_threadpool(cf.segredo, token, nome, campo)
        except (KeyError, PermissionError) as err:
            return JSONResponse({"erro": str(err).strip("'")}, status_code=404)
        auditar_cofre(s, "cofre.revelar", alvo=nome, resultado=campo + ("" if no_notebook(request) else " (celular)"))
        return JSONResponse({"valor": valor}, headers={"Cache-Control": "no-store"})

    async def acao_nucleo(request: Request, acao: str, fazer, voltar: str):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        if not pode(s, "avisa"):
            return erro(s, "O seu papel não permite isso.", 403)
        try:
            alvo = await run_in_threadpool(fazer, form)
        except (ValueError, KeyError) as err:
            return erro(s, f"Recusado: {err}")
        c = con()
        try:
            banco.auditar(c, acao, organizacao_id=s["organizacao_id"], usuario_id=s["usuario_id"], alvo=str(alvo)[:200], nivel="avisa")
        finally:
            c.close()
        return ir(voltar)

    @app.post("/roteiro/feito")
    async def roteiro_feito(request: Request):
        return await acao_nucleo(request, "roteiro.feito", lambda f: telas.marcar_feito(str(f.get("passo", ""))[:60]), "/roteiro")

    @app.post("/nucleo/lembrar")
    async def nucleo_lembrar(request: Request):
        return await acao_nucleo(request, "nucleo.lembrar",
                                 lambda f: telas.lembrar(str(f.get("texto", "")), str(f.get("tipo", "nota"))), "/nucleo")

    @app.post("/nucleo/tarefa-nova")
    async def nucleo_tarefa_nova(request: Request):
        return await acao_nucleo(request, "nucleo.tarefa", lambda f: telas.tarefa_nova(str(f.get("titulo", ""))), "/nucleo")

    @app.post("/nucleo/tarefa")
    async def nucleo_tarefa(request: Request):
        def feita(f):
            tid = str(f.get("id", ""))
            if not tid.isdigit():
                raise ValueError("id inválido")
            telas.tarefa_feita(int(tid))
            return f"tarefa {tid} feita"
        return await acao_nucleo(request, "nucleo.tarefa-feita", feita, "/nucleo")

    @app.get("/execucao/{id_}")
    async def execucao(request: Request, id_: str):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            x = c.execute("SELECT * FROM central_execucoes WHERE id = ? AND organizacao_id = ?",
                          (id_, s["organizacao_id"])).fetchone()
        finally:
            c.close()
        if not x:
            return erro(s, "Execução não encontrada.", 404)
        args = " ".join(json.loads(x["args"]))
        estado = "rodando…" if x["fim"] is None else f"terminou com código {x['codigo']}"
        saida = "" if x["fim"] is None else e(x["saida"])
        corpo = (f'<p><strong>{e(x["receita"])}</strong> <code>{e(args)}</code> · {e(ROTULO_NIVEL.get(x["nivel"], x["nivel"]))} · '
                 f'<span data-estado-de="{e(id_)}">{e(estado)}</span></p>'
                 f'<pre class="saida" data-id="{e(id_)}" data-vivo="{1 if x["fim"] is None else 0}">{saida}</pre>'
                 '<p><a href="/">Voltar ao Início</a> · <a href="/comandos">Comandos</a></p>')
        return HTMLResponse(pagina(f"Execução: {x['receita']}", corpo, s))

    @app.get("/execucao/{id_}/eventos")
    async def eventos(request: Request, id_: str):
        s = sessao_de(request)
        if not s:
            return Response(status_code=401)
        c = con()
        try:
            x = c.execute("SELECT id FROM central_execucoes WHERE id = ? AND organizacao_id = ?",
                          (id_, s["organizacao_id"])).fetchone()
        finally:
            c.close()
        if not x:
            return Response(status_code=404)

        async def fluxo():
            desde = 0
            while True:
                lido = ex.ler(id_, desde)
                if lido is None:
                    c2 = con()
                    try:
                        y = c2.execute("SELECT saida, codigo FROM central_execucoes WHERE id = ?", (id_,)).fetchone()
                    finally:
                        c2.close()
                    for linha in (y["saida"] or "").splitlines():
                        yield f"data: {json.dumps(linha, ensure_ascii=False)}\n\n"
                    yield f"event: fim\ndata: {y['codigo']}\n\n"
                    return
                linhas, fim, codigo, desde = lido
                for linha in linhas:
                    yield f"data: {json.dumps(linha, ensure_ascii=False)}\n\n"
                if fim:
                    yield f"event: fim\ndata: {codigo}\n\n"
                    return
                if await request.is_disconnected():
                    return
                await asyncio.sleep(0.3)

        return StreamingResponse(fluxo(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"})

    @app.get("/aprovar")
    async def aprovar_tela(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            pend = pendentes(c, s["organizacao_id"])
            feitas = c.execute("SELECT * FROM central_aprovacoes WHERE organizacao_id = ? AND estado != 'pendente' "
                               "ORDER BY criado DESC LIMIT 15", (s["organizacao_id"],)).fetchall()
        finally:
            c.close()
        corpo = ['<section><h2>Pendentes</h2>']
        if not pend:
            corpo.append('<p class="calmo">Nada esperando você.</p>')
        corpo.extend(cartao_aprovacao(s["csrf"], a, dados, "/aprovar") for a in pend)
        corpo.append('</section><section><h2>Decididas</h2>')
        corpo.append('<table><tr><th>Receita</th><th>Estado</th><th>Quando</th></tr>' + "".join(
            f'<tr><td>{e(a["receita"])} <code>{e(" ".join(json.loads(a["args"])))}</code></td><td>{e(a["estado"])}</td>'
            f'<td>{e(data(a["decidido_em"] or a["expira"]))}</td></tr>' for a in feitas) + '</table></section>')
        return HTMLResponse(pagina("Aprovar", "".join(corpo), s, len(pend)))

    @app.post("/aprovar/{id_}")
    async def aprovar(request: Request, id_: str):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        try:
            form = await form_com_csrf(request, s)
        except PermissionError as err:
            return erro(s, str(err), 403)
        aprovar_ = form.get("acao") == "aprovar"
        c = con()
        try:
            if not banco.papel(c, s["papel"])["pode_aprovar"]:
                return erro(s, "O seu papel não pode aprovar.", 403)
            atual = c.execute("SELECT * FROM central_aprovacoes WHERE id = ? AND organizacao_id = ?",
                              (id_, s["organizacao_id"])).fetchone()
            if not atual:
                return erro(s, "Aprovação não encontrada.", 404)
            r = dados["receitas"].get(atual["receita"])
            args = json.loads(atual["args"])
            if aprovar_:
                if not r or r["nivel"] not in NIVEL_ORDEM:
                    return erro(s, "Essa receita não pode mais rodar pela Central (allowlist mudou).", 409)
                if r.get("confirmacao_dupla") and str(form.get("confirmacao", "")).strip() != (args[0] if args else ""):
                    return erro(s, "A confirmação não bate. Nada foi feito.")
                pedido_orig = json.loads(atual["pedido"] or "{}")
                if pedido_orig:
                    try:
                        args2, nivel2 = allowlist.montar(dados, atual["receita"], pedido_orig.get("campos"),
                                                         pedido_orig.get("opcoes"), pedido_orig.get("subcomando"))
                    except allowlist.ErroAllowlist as err:
                        return erro(s, f"A allowlist mudou e este pedido não passa mais: {err}. Nada foi feito.", 409)
                    if args2 != args:
                        return erro(s, "A allowlist mudou os argumentos deste pedido. Peça de novo. Nada foi feito.", 409)
                problema = ex.sem_vaga([atual["receita"]])
                if problema:
                    return erro(s, problema, 409)
            decidida = banco.decidir_aprovacao(c, id_, s["organizacao_id"], s["usuario_id"], aprovar_)
            if not decidida:
                return erro(s, "Essa aprovação já foi decidida ou expirou. Peça de novo.", 409)
            banco.auditar(c, "aprovacao." + ("aprovada" if aprovar_ else "recusada"), organizacao_id=s["organizacao_id"],
                          usuario_id=s["usuario_id"], alvo=f"{id_} {atual['receita']}", nivel="pede-ok")
        finally:
            c.close()
        if not aprovar_:
            return ir("/" if form.get("voltar") == "/" else "/aprovar")  # recusou no Início: volta para o Início
        resp = iniciar(s, atual["receita"], args, "pede-ok", "aprovacao")
        if not isinstance(resp, RedirectResponse):
            c = con()
            try:
                banco.devolver_aprovacao(c, id_)  # não começou: a aprovação volta para a lista
            finally:
                c.close()
        if isinstance(resp, RedirectResponse):
            exec_id = resp.headers["location"].rsplit("/", 1)[-1]
            c = con()
            try:
                c.execute("UPDATE central_aprovacoes SET execucao_id = ? WHERE id = ?", (exec_id, id_))
            finally:
                c.close()
        return resp

    @app.get("/auditoria")
    async def auditoria(request: Request):
        s = sessao_de(request)
        if not s:
            return ir("/login")
        c = con()
        try:
            ok, linha = banco.verificar_auditoria(c)
            regs = c.execute("SELECT a.*, u.nome FROM central_auditoria a LEFT JOIN central_usuarios u ON u.id = a.usuario_id "
                             "WHERE a.organizacao_id = ? OR a.organizacao_id IS NULL ORDER BY a.id DESC LIMIT 100",
                             (s["organizacao_id"],)).fetchall()
        finally:
            c.close()
        estado = ('<p class="ok">✅ Corrente íntegra: nenhuma linha foi apagada ou mudada.</p>' if ok else
                  f'<p class="erro">🚨 Auditoria alterada a partir da linha {linha}.</p>')
        tv = transversal("auditoria")
        cab = (f'<p class="sub sub-curta">{e(tv["trabalho"])}</p>' + str(COMP.selo(minha.contagem(tv["elementos"])))
               + '<section class="cartao mt16"><h2>Últimas ações</h2>')
        tabela = '<table class="tabela"><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Alvo</th><th>Resultado</th></tr>' + "".join(
            f'<tr><td>{e(data(r["quando"]))}</td><td>{e(r["nome"] or r["origem"])}</td><td>{e(r["acao"])}</td>'
            f'<td>{e(r["alvo"][:90])}</td><td>{e(r["resultado"][:60])}</td></tr>' for r in regs) + '</table>'
        return HTMLResponse(pagina("Auditoria", cab + estado + tabela + "</section>", s))

    @app.get("/api/status")
    async def status(request: Request):
        s = sessao_de(request)
        if not s:
            return JSONResponse({"erro": "login"}, status_code=401)
        c = con()
        try:
            ok = banco.auditoria_resumo(c)
            n = len(pendentes(c, s["organizacao_id"]))
        finally:
            c.close()
        return {"usuario": s["nome"], "papel": s["papel"], "pendentes": n, "rodando": ex.em_andamento(), "auditoria_ok": ok}

    @app.get("/manifest.webmanifest")
    async def manifesto():
        return Response((Path(__file__).parent / "static" / "manifest.webmanifest").read_text(encoding="utf-8"),
                        media_type="application/manifest+json")

    return app


ORIGEM = {"regra": ("regra fixa", "0 tokens"), "voce": ("decisão sua", "0 tokens"), "ia-local": ("IA local", "R$ 0"),
          "fila": ("fila", "a fila escolhe o modelo"), "nada": ("não reconhecido", "0 tokens")}


def sugestoes_regra(c, org: int) -> list[tuple[str, int, str]]:
    """Regra de três (ADR 0014): o que a IA local resolveu 3 vezes do mesmo jeito deve virar regra fixa."""
    cont, exemplo = Counter(), {}
    for linha in c.execute("SELECT texto, plano FROM central_prompts WHERE organizacao_id = ? AND origem = 'ia-local' "
                           "ORDER BY criado DESC LIMIT 300", (org,)):
        passos = [p for p in json.loads(linha["plano"])["passos"] if not p.get("erro")]
        chave = " + ".join(" ".join(x for x in (p["receita"], p.get("subcomando")) if x) for p in passos)
        if chave:
            cont[chave] += 1
            exemplo.setdefault(chave, linha["texto"])
    return [(k, n, exemplo[k]) for k, n in cont.most_common() if n >= 3]


def cartao_aprovacao(csrf: str, a, dados: dict, voltar: str) -> str:
    r = dados["receitas"].get(a["receita"], {})
    args = json.loads(a["args"])
    dupla = ""
    if r.get("confirmacao_dupla"):
        dupla = (f'<label>Para confirmar, digite <strong>{e(args[0] if args else "")}</strong>'
                 '<input name="confirmacao" autocomplete="off" inputmode="numeric" required></label>')
    return (f'<div class="cartao"><p><strong>{e(a["receita"])}</strong> <code>{e(" ".join(args))}</code></p>'
            f'<p class="calmo">{e(r.get("descricao", ""))}{(" · " + e(r["motivo"])) if r.get("motivo") else ""}</p>'
            f'<p class="calmo">Pedido em {e(data(a["criado"]))} · vale até {e(a["expira"][11:16])}</p>'
            f'<form method="post" action="/aprovar/{e(a["id"])}" data-confirmar="Rodar {e(a["receita"])} agora?">'
            f'<input type="hidden" name="csrf" value="{e(csrf)}"><input type="hidden" name="voltar" value="{e(voltar)}">{dupla}'
            '<div class="linha"><button name="acao" value="aprovar">✅ Aprovar e rodar</button>'
            '<button name="acao" value="recusar" class="secundario" formnovalidate>❌ Recusar</button></div></form></div>')


def caixa_pedido(csrf: str, recentes) -> str:
    lista = "".join(f'<li><a href="/prompt/{e(p["id"])}">{e(p["texto"][:70])}</a> '
                    f'<span class="calmo">· {e(ORIGEM.get(p["origem"], (p["origem"], ""))[0])}</span></li>' for p in recentes)
    return ('<section class="pedido"><h2>O que você quer fazer?</h2>'
            '<form method="post" action="/prompt" data-pensando="Pensando… (a IA local pode levar até 1 minuto)">'
            f'<input type="hidden" name="csrf" value="{e(csrf)}">'
            '<textarea name="texto" rows="3" maxlength="1000" required placeholder="Ex.: o que estudo hoje? · como está o backup? · '
            'crie a página de vendas do curso de lógica · lembre que o HD externo está na gaveta"></textarea>'
            '<button>Enviar</button></form>'
            '<p class="calmo">Primeiro tento por regra (0 tokens); depois a IA local (R$ 0). Ações que mudam algo pedem o seu ✅.</p>'
            + (f'<details><summary>Pedidos recentes</summary><ul>{lista}</ul></details>' if recentes else "") + '</section>')


def tela_pedido(csrf: str, x, estados: dict) -> str:
    plano = json.loads(x["plano"])
    nome, custo = ORIGEM.get(x["origem"], (x["origem"], ""))
    tok = f" · ~{x['tokens']} tokens" if x["tokens"] else ""
    partes = [f'<section><p class="pedido-texto">“{e(x["texto"])}”</p>'
              f'<p><span class="nivel">{e(nome)}</span> <span class="calmo">{e(custo)}{tok}</span></p>']
    if plano.get("resposta"):
        partes.append(f'<p>{e(plano["resposta"])}</p>')
    if plano.get("sensivel"):
        partes.append(f'<p class="erro">Dado sensível no pedido ({e(", ".join(plano["sensivel"]))}): só IA local.</p>')
    partes.append('</section>')
    if plano["passos"]:
        partes.append('<section><h2>Plano</h2><ol>')
        for p in plano["passos"]:
            rot = " ".join(v for v in (p["receita"], *(p.get("args") or [])) if v)
            if p.get("erro"):
                partes.append(f'<li><code>{e(p["receita"])}</code> <span class="erro">recusado: {e(p["erro"])}</span></li>')
            else:
                partes.append(f'<li><code>just {e(rot)}</code> <span class="nivel n-{e(p["nivel"])}">{e(ROTULO_NIVEL[p["nivel"]])}</span></li>')
        partes.append('</ol>')
        validos = [p for p in plano["passos"] if not p.get("erro")]
        if x["executado"] is None and validos:
            partes.append(f'<form method="post" action="/prompt/{e(x["id"])}/executar">'
                          f'<input type="hidden" name="csrf" value="{e(csrf)}"><button>Executar plano</button></form>'
                          '<p class="calmo">O que pede aprovação vai para a tela Aprovar; o resto roda agora.</p>')
        partes.append('</section>')
    feitos = json.loads(x["execucoes"])
    if feitos:
        partes.append('<section><h2>Resultado</h2>')
        for f in feitos:
            if f.get("erro"):
                partes.append(f'<p><code>{e(f["rotulo"])}</code> <span class="erro">{e(f["erro"])}</span></p>')
            elif f.get("aprovacao"):
                partes.append(f'<p><code>{e(f["rotulo"])}</code> → <a href="/aprovar">esperando o seu ✅</a></p>')
            else:
                y = estados.get(f["execucao"])
                vivo = y is None or y["fim"] is None
                estado = "rodando…" if vivo else ("terminou: ok" if y["codigo"] == 0 else f"terminou com código {y['codigo']}")
                saida = "" if vivo else e(y["saida"])
                partes.append(f'<h3><a href="/execucao/{e(f["execucao"])}">{e(f["rotulo"])}</a> · '
                              f'<span data-estado-de="{e(f["execucao"])}">{e(estado)}</span></h3>'
                              f'<pre class="saida" data-id="{e(f["execucao"])}" data-vivo="{1 if vivo else 0}">{saida}</pre>')
        partes.append('</section>')
    partes.append('<p><a href="/">Voltar ao Início</a></p>')
    return "".join(partes)



# ---------------------------------------------------------------------- HTML
def tela(modelo: str, titulo: str, s: dict | None, pendentes: int | None = None, **ctx) -> str:
    """Uma tela em template, dentro da casca da Minha AMtech (templates/base.html)."""
    rota = (s or {}).get("rota", "/")
    agora_ = banco.agora().astimezone()
    hm = agora_.hour * 60 + agora_.minute
    silencio = agora_.weekday() == 6 or hm >= 22 * 60 + 30 or hm < 6 * 60 + 30  # rotina: silêncio das 22h30 às 6h30 e no domingo
    return TEMPLATES.get_template(modelo).render(titulo=titulo, s=s, pendentes=pendentes, atual=casca.destino_de(rota),
                                               voltar=rota, busca=ctx.pop("busca", ""), silencio=silencio, **ctx)


def pagina(titulo: str, corpo: str, s: dict | None, pendentes: int | None = None) -> str:
    """Tela antiga (v1): o corpo vem pronto do código, dentro da casca nova (templates/v1.html)."""
    return tela("v1.html", titulo, s, pendentes, corpo=Markup(corpo))


ROTULO_ESTADO = {"pronto": "pronto", "parcial": "em parte", "falta": "ainda não"}


def tela_destino(d: dict, topo: str = "") -> str:
    """Página de um destino: o trabalho dele, as telas da v1 que moram nele e o que ainda vai ter (de central-telas.json)."""
    telas_v1 = casca.telas_de(d["id"])
    lista = ("<section><h2>Telas</h2><ul class=\"guardar\">" + "".join(
        f'<li><a href="{e(r)}">{e(rot)}</a></li>' for r, rot in telas_v1) + "</ul></section>") if telas_v1 else ""
    elementos = "".join(f'<li><span class="nivel e-{e(x["estado"])}">{e(ROTULO_ESTADO.get(x["estado"], x["estado"]))}</span> '
                        f'{e(x["nome"])}</li>' for x in d.get("elementos", []))
    falta = (f'<section><h2>O que esta área vai ter</h2><ul class="guardar">{elementos}</ul>'
             '<p class="calmo">Plano completo no protótipo e em docs/central/requisitos.md.</p></section>') if elementos else ""
    vazio = "" if telas_v1 or topo else '<p class="calmo">Nenhuma tela pronta aqui ainda.</p>'
    return f'<p class="calmo">{e(d.get("trabalho", ""))}</p>{topo}{lista}{vazio}{falta}'


def tela_menu_completo(q: str = "", receitas: dict | None = None) -> str:
    """Todos os destinos e as telas de cada um; com busca, só o que bate com o texto, mais os comandos da allowlist."""
    q = " ".join(q.lower().split())[:60]
    bate = lambda *xs: not q or any(q in (x or "").lower() for x in xs)  # noqa: E731
    blocos = []
    for d in casca.DESTINOS:
        sub = [(r, rot) for r, rot in casca.telas_de(d["id"]) if r != d["url"] and bate(rot, d["nome"])]
        if not (bate(d["nome"], d.get("trabalho")) or sub):
            continue
        lista = "".join(f'<li><a href="{e(r)}">{e(rot)}</a></li>' for r, rot in sub)
        blocos.append(f'<section><h2><a href="{e(d["url"])}">{e(d["nome"])}</a></h2>'
                      f'<p class="calmo">{e(d.get("trabalho", ""))}</p>' + (f'<ul class="guardar">{lista}</ul>' if lista else "") + "</section>")
    if q and receitas:
        achados = [(n, r) for n, r in sorted(receitas.items()) if r["nivel"] in NIVEL_ORDEM and bate(n, r.get("descricao"))][:20]
        if achados:
            blocos.append('<section><h2>Comandos</h2><ul class="guardar">' + "".join(
                f'<li><a href="/comandos"><code>{e(n)}</code></a> <span class="calmo">{e(r.get("descricao", ""))}</span></li>'
                for n, r in achados) + "</ul></section>")
    if not q:
        blocos.append('<section><h2><a href="/prototipo/">Protótipo</a></h2><p class="calmo">O protótipo inteiro, com dados simulados, '
                      'para comparar com as telas reais. Nada ali roda de verdade.</p></section>')
    return "".join(blocos) or f'<p class="calmo">Nada encontrado para “{e(q)}”.</p>'


def transversal(id_: str) -> dict:
    return next(x for x in minha.catalogo()["transversais"] if x["id"] == id_)


COR_ORIGEM = {"regra": "ok", "voce": "al", "ia-local": "ac", "fila": "ac", "nada": "ne"}
CHIPS_DELEGAR = ["o que estudo hoje?", "guardar um material", "como está o backup?", "aprovar o PR 53", "criar uma landing page para o mini-curso"]


PAGINAS_PALETA = [("Perguntar aos seus materiais", "/perguntar", "search"), ("Auditoria", "/auditoria", "rotate"),
                  ("Configurações", "/configuracoes", "wrench"), ("Guardar material", "/guardar", "caixa"),
                  ("Para você decidir", "/aprovar", "bell"), ("Requisitos da Central", "/setup?aba=requisitos", "check"),
                  ("Ideias fora do plano", "/setup?aba=ideias", "pencil"), ("Protótipo (dados simulados)", "/prototipo/", "fora")]
ABAS_ESTUDAR = [("hoje", "Hoje"), ("trilhas", "Trilhas"), ("conteudos", "Conteúdos"), ("revisar", "Revisar"), ("leituras", "Leituras"),
                ("validar", "Validar notas"), ("carreira", "Carreira"), ("progresso", "Progresso")]
CHECAGENS = [("Cada afirmação tem fonte", "o fontes citar confere o trecho letra por letra na fonte original"),
             ("Termos do glossário", "cada termo bate com a definição da fonte"),
             ("Contradições", "a IA local aponta onde a nota diverge das fontes; ela não reescreve a sua nota"),
             ("Exercícios conferem", "N1 a N4 cobram o que a nota diz"),
             ("Revisão de quem sabe", "professor da Licenciatura ou mentor confirma; sem isso a nota não vira livro nem aula paga")]


class Rx:
    """Botões e formulários das receitas da allowlist para os templates: sempre o mesmo POST /rodar, com CSRF, e o servidor
    confere receita, subcomando e argumentos de novo. Receita que não roda pela Central vira o aviso de rodar no terminal."""

    def __init__(self, csrf: str, dados: dict):
        self.csrf, self.dados = csrf, dados

    def _r(self, nome: str) -> dict | None:
        r = self.dados["receitas"].get(nome)
        return r if r and r["nivel"] in NIVEL_ORDEM else None

    def botao(self, nome: str, rotulo: str, sub: str | None = None, icone: str | None = None, classe: str = "btn",
              valores: list[str] | None = None, args: dict | None = None) -> Markup:
        if not self._r(nome):
            return Markup(f'<span class="vazio pequeno">Rode no terminal: <code class="cmd">just {e(nome)}</code></span>')
        campos = f'<input type="hidden" name="subcomando" value="{e(sub)}">' if sub else ""
        campos += "".join(f'<input type="hidden" name="sub_{i}" value="{e(v)}">' for i, v in enumerate(valores or [], 1))
        campos += "".join(f'<input type="hidden" name="a_{e(k)}" value="{e(v)}">' for k, v in (args or {}).items())
        ic_ = casca.icone(icone, "i16") if icone else ""
        return Markup(f'<form class="inline" method="post" action="/rodar"><input type="hidden" name="csrf" value="{e(self.csrf)}">'
                      f'<input type="hidden" name="receita" value="{e(nome)}">{campos}<button class="{e(classe)}">{ic_}{e(rotulo)}</button></form>')

    def form(self, nome: str, sub: str | None = None) -> Markup:
        r = self._r(nome)
        if not r:
            return Markup(f'<p class="vazio pequeno">Rode no terminal: <code class="cmd">just {e(nome)}</code></p>')
        return Markup(form_receita(self.csrf, self.dados, nome, r, sub))


CHIPS_INICIO = [("o que estudo hoje?", None), ("guardar um material", "/guardar"), ("perguntar aos materiais", "/perguntar"),
                ("abrir rendas", "/negocios?aba=rendas")]  # como no protótipo: os três últimos abrem a tela
ESTAGIOS = {"construcao": "construção", "validacao": "validação", "lancado": "lançado"}
COMP = None  # macros de _comp.html para o HTML das telas antigas (definido depois dos globais)
TEMPLATES.globals.update(ic=lambda nome, classe="": Markup(casca.icone(nome, classe)),
                         logo=lambda nome, rotulo="": Markup(casca.logo(nome, rotulo)), destinos=casca.DESTINOS,
                         nivel_rot=minha.NIVEL_ROT, nivel_cor=minha.NIVEL_COR)  # globais: os macros importados não veem o contexto
COMP = TEMPLATES.get_template("_comp.html").make_module()


# ---------------------------------------------------------------------- cofre
def tela_cofre_trancado(csrf: str, bloqueado_s: int, notebook: bool) -> str:
    if bloqueado_s:
        return f'<p class="erro">Muitas senhas mestras erradas. O cofre libera em {bloqueado_s // 60 + 1} min.</p>'
    celular = "" if notebook else ('<p class="calmo">Pelo celular, cada senha pede a senha mestra de novo antes de aparecer.</p>')
    return ('<form method="post" action="/cofre/abrir" class="cartao">'
            f'<input type="hidden" name="csrf" value="{e(csrf)}">'
            '<p>O cofre é o seu arquivo do KeePassXC. A Central só lê dele e não guarda nenhuma senha.</p>'
            '<label>Senha mestra do cofre<input name="mestre" type="password" autocomplete="off" required autofocus></label>'
            '<label>Ficar aberto por<select name="minutos"><option value="5">5 min</option>'
            '<option value="15" selected>15 min</option><option value="30">30 min</option><option value="60">1 hora</option></select></label>'
            f'<button>Desbloquear</button></form>{celular}')


def tela_cofre_lista(csrf: str, q: str, lista: list[str], minutos: int, caminho: str) -> str:
    grupos: dict[str, list[str]] = {}
    for n in lista[:300]:
        g, _, t = n.rpartition("/")
        grupos.setdefault(g or "(sem grupo)", []).append(n)
    blocos = "".join(
        f'<section><h2>{e(g)}</h2><ul class="cofre-lista">'
        + "".join(f'<li><a href="/cofre/ver?e={quote(n, safe="")}">{e(n.rsplit("/", 1)[-1])}</a></li>' for n in itens)
        + '</ul></section>' for g, itens in grupos.items())
    vazio = '<p class="calmo">Nada encontrado.</p>' if not lista else ""
    mais = f'<p class="calmo">Mostrando 300 de {len(lista)}. Refine a busca.</p>' if len(lista) > 300 else ""
    return (f'<p class="calmo">Aberto por mais {minutos} min · {e(caminho)}</p>'
            '<form method="get" action="/cofre" class="busca">'
            f'<input name="q" value="{e(q)}" placeholder="Buscar: github, banco, token..." autofocus>'
            '<button>Buscar</button></form>'
            f'<form method="post" action="/cofre/trancar"><input type="hidden" name="csrf" value="{e(csrf)}">'
            f'<button class="secundario">Trancar agora</button></form>{vazio}{blocos}{mais}')


def tela_cofre_entrada(csrf: str, d: dict, notebook: bool) -> str:
    nome = d["nome"]
    mestre = "" if notebook else ('<label>Senha mestra (pedida no celular)'
                                  '<input type="password" data-cofre-mestre autocomplete="off"></label>')
    botoes = (f'<button type="button" data-cofre="copiar" data-campo="senha">Copiar senha</button>'
              f'<button type="button" class="secundario" data-cofre="mostrar" data-campo="senha">Mostrar por 20 s</button>')
    if d["tem_totp"]:
        botoes += '<button type="button" data-cofre="copiar" data-campo="totp">Copiar código 2FA</button>'
    usuario = (f'<p>Usuário: <code>{e(d["usuario"])}</code> '
               f'<button type="button" class="link" data-copiar-texto="{e(d["usuario"])}">copiar</button></p>') if d["usuario"] else ""
    url = f'<p>Site: <code>{e(d["url"])}</code></p>' if d["url"] else ""
    notas = ('<p>Notas: <button type="button" class="secundario" data-cofre="mostrar" data-campo="notas">Mostrar notas por 60 s</button></p>'
             '<pre class="notas" data-cofre-alvo="notas" hidden></pre>') if d["tem_notas"] else ""
    return (f'<p class="calmo">{e(nome)}</p>{usuario}{url}'
            f'<div class="cartao" data-cofre-entrada="{e(nome)}" data-csrf="{e(csrf)}">'
            f'<p>Senha: <span data-cofre-valor>••••••••••••</span></p>{mestre}<p>{botoes}</p>{notas}'
            '<p class="calmo" data-cofre-estado></p></div>'
            '<p><a href="/cofre">Voltar ao cofre</a></p>')


TIPO_COFRE = {"conta": "login", "gerar": "o setup gera", "externa": "chave de provedor", "chave": "token", "ssh": "chave SSH",
              "anotacao": "anotação", "memoria": "fora do cofre"}


def abas_cofre(atual: str) -> str:
    def aba(valor: str, rotulo: str) -> str:
        url = "/cofre" + (f"?aba={valor}" if valor else "")
        atributo = ' aria-current="page"' if atual == valor else ""
        return f'<a href="{url}"{atributo}>{rotulo}</a>'
    return f'<nav class="abas">{aba("", "Minhas entradas")}{aba("guardar", "O que guardar")}</nav>'


def nome_sugerido(i: dict) -> str:
    """Título da entrada que a Central reconhece: o mesmo texto que ela procura (a 'chave' do inventário)."""
    if i.get("entrada"):
        return i["entrada"].rsplit("/", 1)[-1]
    c = i["chave"]
    return c if "." in c else c[:1].upper() + c[1:]


def tela_cofre_guardar(itens: list[dict], aberto: bool) -> str:
    """Inventário do setup (docs/senhas.md) com o que já está no cofre. Nenhuma senha aqui: só nomes."""
    fora = [i for i in itens if i["tipo"] == "memoria"]
    conta = [i for i in itens if i["tipo"] != "memoria"]
    tem = [i for i in conta if i["no_cofre"]]
    if aberto:
        topo = (f'<p><strong>{len(tem)} de {len(conta)}</strong> já estão no cofre. Faltam {len(conta) - len(tem)}. '
                '<progress max="' + str(len(conta)) + f'" value="{len(tem)}"></progress></p>')
    else:
        topo = (f'<p>{len(conta)} itens para guardar no cofre e {len(fora)} fora dele. '
                '<a href="/cofre">Desbloqueie o cofre</a> para ver o que já está lá.</p>')
    topo += ('<p class="calmo">A lista vem do próprio setup (contas, serviços, chaves e o que estava no caderno). '
             'Para guardar um item, crie no KeePassXC uma entrada com o nome sugerido, no grupo indicado.</p>')
    grupos: dict[str, list[dict]] = {}
    for i in conta:
        grupos.setdefault(i["grupo"], []).append(i)
    blocos = []
    for g, its in grupos.items():
        faltam = sum(1 for i in its if not i["no_cofre"])
        resumo = f"faltam {faltam} de {len(its)}" if aberto else f"{len(its)} itens"
        linhas = []
        for i in its:
            if i["no_cofre"]:
                marca = f'✅ <a href="/cofre/ver?e={quote(i["no_cofre"], safe="")}">{e(i["nome"])}</a>'
            else:
                marca = ("⬜ " if aberto else "") + e(i["nome"])
            sugestao = "" if i["no_cofre"] else f' <span class="calmo">· no cofre: grupo <b>{e(g)}</b>, título <b>{e(nome_sugerido(i))}</b></span>'
            obs = f'<br><span class="calmo">{e(i["obs"])}</span>' if i.get("obs") else ""
            linhas.append(f'<li>{marca} <span class="nivel">{e(TIPO_COFRE.get(i["tipo"], i["tipo"]))}</span>{sugestao}{obs}</li>')
        aberto_det = " open" if aberto and faltam and g.startswith(("00", "20")) else ""
        blocos.append(f'<details class="cartao"{aberto_det}><summary><strong>{e(g)}</strong> · {resumo}</summary>'
                      f'<ul class="guardar">{"".join(linhas)}</ul></details>')
    extra = "".join(f'<li>🔒 {e(i["nome"])}<br><span class="calmo">{e(i.get("obs", ""))}</span></li>' for i in fora)
    fora_html = f'<section><h2>Fora do cofre, de propósito</h2><ul class="guardar">{extra}</ul></section>' if fora else ""
    return topo + "".join(blocos) + fora_html


def tela_login(pre: str, msg: str = "") -> str:
    aviso = f'<p class="erro">{e(msg)}</p>' if msg else ""
    return (f'{aviso}<form method="post" action="/login" class="cartao">'
            f'<input type="hidden" name="pre" value="{e(pre)}">'
            '<label>Usuário<input name="usuario" autocomplete="username" required autofocus></label>'
            '<label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>'
            '<button>Entrar</button></form>'
            '<p class="calmo">Sem usuário? No Ubuntu: <code>just central-usuario alan</code></p>')


def data(iso: str | None) -> str:
    """2026-11-27T03:44:14 → 27/11 03:44"""
    return f"{iso[8:10]}/{iso[5:7]} {iso[11:16]}" if iso and len(iso) >= 16 else ""


def tabela_execucoes(linhas) -> str:
    if not linhas:
        return '<p class="calmo">Nada rodou ainda.</p>'
    return ('<table><tr><th>Receita</th><th>Quando</th><th>Resultado</th></tr>' + "".join(
        f'<tr><td><a href="/execucao/{e(x["id"])}">{e(x["receita"])}</a> <code>{e(" ".join(json.loads(x["args"])))[:60]}</code></td>'
        f'<td>{e(data(x["inicio"]))}</td><td>{"rodando" if x["fim"] is None else ("ok" if x["codigo"] == 0 else "falhou")}</td></tr>'
        for x in linhas) + '</table>')


def _opcoes_fixas(padrao: str) -> list[str] | None:
    m = re.fullmatch(r"\^\(([a-z0-9|_.-]+)\)\$", padrao)
    return m.group(1).split("|") if m else None


def _campo(dados: dict, nome_html: str, rotulo: str, ref: str, obrigatorio: bool) -> str:
    req = " required" if obrigatorio else ""
    if ref.startswith("texto:"):
        n = int(ref.split(":", 1)[1])
        if n > 200:
            return f'<label>{e(rotulo)}<textarea name="{e(nome_html)}" maxlength="{n}" rows="3"{req}></textarea></label>'
        return f'<label>{e(rotulo)}<input name="{e(nome_html)}" maxlength="{n}"{req}></label>'
    padrao = dados["padroes"].get(ref, ref)
    fixas = _opcoes_fixas(padrao)
    if fixas:
        vazio = "" if obrigatorio else '<option value="">(nenhum)</option>'
        ops = "".join(f'<option>{e(o)}</option>' for o in fixas)
        return f'<label>{e(rotulo)}<select name="{e(nome_html)}"{req}>{vazio}{ops}</select></label>'
    return (f'<label>{e(rotulo)}<input name="{e(nome_html)}" pattern="{e(padrao.strip("^$"))}" autocomplete="off"'
            f' placeholder="{e(ref)}"{req}></label>')


BOTAO = {"pedir": "Enviar para a fila", "lembrar": "Guardar", "buscar": "Buscar"}


def form_receita(csrf: str, dados: dict, nome: str, r: dict, sub: str | None = None) -> str:
    nivel = r["nivel"]
    if sub and sub in r.get("subcomandos_pede_ok", []):
        nivel = "pede-ok"
    partes = [f'<form method="post" action="/rodar"><input type="hidden" name="csrf" value="{e(csrf)}">'
              f'<input type="hidden" name="receita" value="{e(nome)}">']
    if sub is not None:
        partes.append(f'<input type="hidden" name="subcomando" value="{e(sub)}">')
        for i, ref in enumerate(r["subcomandos"][sub], 1):
            partes.append(_campo(dados, f"sub_{i}", ref.split(":")[0], ref, True))
    for a in r.get("args", []):
        ref = f"texto:{a['max']}" if a.get("tipo") == "texto" else a["padrao"]
        partes.append(_campo(dados, "a_" + a["nome"], a["nome"], ref, a.get("obrigatorio", True)))
    for o in r.get("opcoes", []):
        partes.append(f'<label class="check"><input type="checkbox" name="opcao" value="{e(o)}"> {e(o)}</label>')
    for o in r.get("opcoes_pede_ok", []):
        partes.append(f'<label class="check"><input type="checkbox" name="opcao" value="{e(o)}"> {e(o)} (pede aprovação)</label>')
    botao = "Pedir aprovação" if nivel == "pede-ok" else BOTAO.get(nome, "Rodar")
    partes.append(f'<button>{botao}</button></form>')
    return "".join(partes)


def form_rapido(csrf: str, receita: str, sub: str | None, opcoes: list[str], rotulo: str) -> str:
    extra = f'<input type="hidden" name="subcomando" value="{e(sub)}">' if sub else ""
    extra += "".join(f'<input type="hidden" name="opcao" value="{e(o)}">' for o in opcoes)
    return (f'<form method="post" action="/rodar"><input type="hidden" name="csrf" value="{e(csrf)}">'
            f'<input type="hidden" name="receita" value="{e(receita)}">{extra}<button class="secundario">{e(rotulo)}</button></form>')


def cartao_receita(csrf: str, dados: dict, nome: str, r: dict) -> str:
    cab = (f'<summary><strong>{e(nome)}</strong> <span class="nivel n-{e(r["nivel"])}">{e(ROTULO_NIVEL[r["nivel"]])}</span>'
           f'{" 📱" if r.get("celular") else ""}</summary><p class="calmo">{e(r.get("descricao", ""))}</p>')
    if r["nivel"] == "so-terminal":
        return f'<details class="cartao">{cab}<p class="calmo">Rode no terminal: <code>just {e(nome)}</code> · {e(r.get("motivo", ""))}</p></details>'
    if r.get("subcomandos"):
        corpo = "".join(f'<div class="sub"><h3>{e(nome)} {e(sub)}</h3>{form_receita(csrf, dados, nome, r, sub)}</div>'
                        for sub in r["subcomandos"])
    else:
        corpo = form_receita(csrf, dados, nome, r)
    return f'<details class="cartao" id="{e(nome)}">{cab}{corpo}</details>'
