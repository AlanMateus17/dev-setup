"""Dados das telas da Minha AMtech na Central do notebook (fase B1 em diante).

Duas fontes, e só dado real (decisão do Alan em 01/12):
- o catálogo vem de prototipo.montar(), o mesmo que alimenta o protótipo (data/*.json);
- o progresso vem do nucleo.db: nível de cada módulo (tabela dominio) e blocos de estudo (eventos professor.bloco).
Onde o protótipo mostrava "exemplo", aqui aparece o dado do nucleo.db ou "sem dados ainda".
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from pathlib import Path

import prototipo

DADOS = Path(__file__).resolve().parents[2] / "data"
META_SEMANAL_H = 20  # rotina real (CONTINUAR.md): ~20 h de estudo por semana; 4 h por dia é bônus, nunca dívida
_cache: dict = {"chave": None, "valor": None}


def catalogo() -> dict:
    """O mesmo dicionário do dados.js do protótipo, refeito só quando algum data/*.json muda."""
    chave = max(p.stat().st_mtime_ns for p in DADOS.rglob("*.json"))
    if _cache["chave"] != chave:
        _cache["valor"], _cache["chave"] = prototipo.montar(), chave
    return _cache["valor"]


def nome_trilha(id_: str) -> str:
    return ("Aprofundamento " if id_.startswith("H") else "Etapa ") + id_


def _por_modulo(con) -> dict[str, int]:
    """Nível de cada módulo na tabela dominio; sem nucleo.db (con None), nada registrado ainda."""
    return {r["topico"]: r["nivel"] for r in con.execute("SELECT topico, nivel FROM dominio")} if con is not None else {}


def niveis_por_assunto(con, cat: dict) -> dict[str, int]:
    """Nível 0–4 de cada assunto do mapa: o nível do módulo do currículo que cobre esse assunto (dominio.topico = id do módulo)."""
    por_modulo = _por_modulo(con)
    niveis: dict[str, int] = {}
    for m in cat["modulos"]:
        if m["etapa"] and m["id"] in por_modulo:
            niveis[m["etapa"]] = max(niveis.get(m["etapa"], 0), por_modulo[m["id"]])
    return niveis


def assunto_atual(cat: dict, niveis: dict[str, int]) -> dict | None:
    """O assunto para continuar: o primeiro já começado e não terminado; se não houver, o primeiro liberado e não feito."""
    ordem = [dict(a, trilha=t["id"]) for t in cat["trilhas"] for a in t["assuntos"]]
    liberado = lambda a: all(niveis.get(d, 0) >= 3 for d in a["depende"])  # noqa: E731
    for criterio in (lambda a: 0 < niveis.get(a["id"], 0) < 3, lambda a: niveis.get(a["id"], 0) < 3 and liberado(a)):
        for a in ordem:
            if criterio(a):
                return a
    return None


def continuar(con, cat: dict) -> dict | None:
    niveis = niveis_por_assunto(con, cat)
    a = assunto_atual(cat, niveis)
    if not a:
        return None
    modulo = next((m for m in cat["modulos"] if m["etapa"] == a["id"]), None)
    nv = niveis.get(a["id"], 0)
    niveis_nome = cat["niveis"]  # 0 nada · 1 viu a aula · 2 fez a prática · 3 passou na prova · 4 ensinou
    proximo = (modulo["objetivos"][0] if modulo and modulo["objetivos"]
               else "Próximo passo: " + niveis_nome[min(nv + 1, len(niveis_nome) - 1)])
    return {"assunto": a, "trilha": nome_trilha(a["trilha"]), "modulo": modulo, "nivel": nv, "proximo": proximo,
            "pct": round(100 * nv / 4)}


def semana(con, hoje: date | None = None) -> dict | None:
    """Horas e blocos de estudo dos últimos 7 dias (eventos professor.bloco). None quando nunca houve bloco registrado."""
    hoje = hoje or date.today()
    if not con.execute("SELECT 1 FROM eventos WHERE tipo = 'professor.bloco' LIMIT 1").fetchone():
        return None
    inicio = hoje - timedelta(days=6)
    por_dia = {inicio + timedelta(days=i): 0 for i in range(7)}
    minutos = 0
    for r in con.execute("SELECT quando, dados FROM eventos WHERE tipo = 'professor.bloco' AND quando >= ?", (inicio.isoformat(),)):
        dia = datetime.fromisoformat(r["quando"]).date()
        if dia in por_dia:
            por_dia[dia] += 1
            try:
                minutos += int(json.loads(r["dados"] or "{}").get("minutos") or 0)
            except (ValueError, TypeError):
                pass  # bloco sem minutos registrados conta como bloco, sem horas
    seguidos, d = 0, hoje
    while con.execute("SELECT 1 FROM eventos WHERE tipo = 'professor.bloco' AND substr(quando, 1, 10) = ? LIMIT 1",
                      (d.isoformat(),)).fetchone():
        seguidos, d = seguidos + 1, d - timedelta(days=1)
    horas = round(minutos / 60, 1)
    letras = "STQQSSD"
    return {"horas": horas, "meta": META_SEMANAL_H, "pct": min(100, round(100 * horas / META_SEMANAL_H)), "seguidos": seguidos,
            "dias": [{"letra": letras[dia.weekday()], "blocos": n, "classe": f"n{min(n, 3)}"} for dia, n in por_dia.items()]}


# ---------------------------------------------------------------- telas por destino (abas comuns, ADR 0028)
NIVEL_ROT = {"automatico": "roda direto", "avisa": "roda e avisa", "pede-ok": "pede seu ok", "so-terminal": "só no terminal"}
NIVEL_COR = {"automatico": "ok", "avisa": "ne", "pede-ok": "al", "so-terminal": "er"}


def tela_de(cat: dict, id_: str) -> dict:
    return next(t for t in cat["telas"] if t["id"] == id_)


def contagem(elementos: list[dict]) -> dict:
    c = {"pronto": 0, "parcial": 0, "falta": 0}
    for x in elementos:
        c[x["estado"]] = c.get(x["estado"], 0) + 1
    return c


def abas(t: dict, proprias: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """As abas da tela e, como no protótipo, Comandos, Camadas e Jornadas quando a tela tem."""
    extra = [("comandos", f"Comandos ({len(t['receitas'])})")] if t["receitas"] else []
    extra += [("camadas", f"Camadas ({len(t['camadas'])})")] if t["camadas"] else []
    extra += [("jornadas", f"Jornadas ({len(t['fluxos'])})")] if t["fluxos"] else []
    return proprias + extra


def aba_valida(lista: list[tuple[str, str]], pedida: str) -> str:
    ids = [a for a, _ in lista]
    return pedida if pedida in ids else ids[0]


def camadas_da_tela(cat: dict, t: dict, filtro: str = "") -> list[dict]:
    f = filtro.lower().strip()
    saida = []
    for cid in t["camadas"]:
        c = next((x for x in cat["camadas"] if x["id"] == cid), None)
        todos = [b for b in cat["blocos"] if b["camada"] == cid]
        bs = [b for b in todos if not f or f in (b["rotulo"] + " " + b["descricao"]).lower()]
        if c and bs:
            saida.append({"camada": c, "blocos": bs, "total": len(todos)})
    return saida


def jornadas_da_tela(cat: dict, t: dict) -> list[dict]:
    rot = {b["id"]: b["rotulo"] for b in cat["blocos"]}
    return [{"titulo": f["titulo"], "passos": [{"bloco": rot.get(p["bloco"], p["bloco"]), "descricao": p["descricao"]} for p in f["passos"]]}
            for fid in t["fluxos"] for f in cat["fluxos"] if f["id"] == fid]


# ---------------------------------------------------------------- Estudar (fase B2)
# Rotina real (CONTINUAR.md): ~20 h por semana; 4 h por dia é bônus, nunca dívida. Índice = date.weekday() (0 = segunda).
ROTINA = [("Segunda", "ofício e setup"), ("Terça", "base do Akita"), ("Quarta", "ofício e setup"), ("Quinta", "bloco profundo"),
          ("Sexta", "matemática"), ("Sábado", "ofício leve e física"), ("Domingo", "folga")]
PASSOS = [("Diagnóstico", 5, "diag", "help"), ("Videoaula", 25, "video", "video"), ("Artigo do assunto", 25, "artigo", "artigo"),
          ("Laboratório", 30, "lab", "lab"), ("Exercícios N1 a N4", 30, "exe", "target"), ("Ficha sem consulta", 15, "ficha", "pencil"),
          ("Prova do assunto", 20, "prova", "award"), ("Colher (vira aula e cartões)", 5, "colher", "rotate")]


def estudo(con, cat: dict, hoje: date | None = None) -> dict:
    """Tudo que o Estudar precisa, com o progresso real do nucleo.db."""
    hoje = hoje or date.today()
    niveis = niveis_por_assunto(con, cat)
    atual = assunto_atual(cat, niveis)
    atual_id = atual["id"] if atual else None
    assuntos: dict[str, dict] = {}
    for t in cat["trilhas"]:
        for a in t["assuntos"]:
            nv = niveis.get(a["id"], 0)
            falta = [d for d in a["depende"] if niveis.get(d, 0) < 3]
            sit = "feito" if nv >= 3 else "agora" if a["id"] == atual_id else "livre" if not falta else "trancado"
            assuntos[a["id"]] = dict(a, trilha=t["id"], nivel=nv, situacao=sit,
                                     motivo="Abre quando você passar na prova de " + ", ".join(falta) if falta else "")
    trilhas = []
    for t in cat["trilhas"]:
        ids = [a["id"] for a in t["assuntos"]]
        feitos = sum(1 for i in ids if assuntos[i]["situacao"] == "feito")
        trilhas.append({"id": t["id"], "nome": nome_trilha(t["id"]), "ids": ids, "pct": round(100 * feitos / len(ids)) if ids else 0,
                        "escritos": sum(1 for a in t["assuntos"] if a["escrito"]), "primeiro": t["assuntos"][0]["titulo"]})
    vencidas = [dict(r) for r in con.execute(
        "SELECT topico, nivel, proxima_revisao FROM dominio WHERE proxima_revisao IS NOT NULL AND proxima_revisao <= ? "
        "ORDER BY proxima_revisao LIMIT 30", (hoje.isoformat(),))] if con is not None else []
    por_modulo = _por_modulo(con)
    total_min = sum(m["min"] or 0 for m in cat["modulos"])
    feito_min = sum(m["min"] or 0 for m in cat["modulos"] if por_modulo.get(m["id"], 0) >= 3)
    return {"assuntos": assuntos, "atual": atual_id, "trilhas": trilhas, "vencidas": vencidas,
            "rotina": ROTINA, "dia": hoje.weekday(), "por_nivel": {n: sum(1 for v in por_modulo.values() if v >= n) for n in (1, 2, 3, 4)},
            "total_min": total_min, "feito_min": feito_min,
            "semanas": -(-(total_min - feito_min) // (60 * META_SEMANAL_H)) if total_min > feito_min else 0,
            "liberados": [a for a in assuntos.values() if a["situacao"] == "livre"][:3]}


def modulo_de(cat: dict, assunto: str) -> dict | None:
    return next((m for m in cat["modulos"] if m["etapa"] == assunto), None)


def conteudos(cat: dict, est: dict, tipo: str = "todos") -> list[dict]:
    videos = [{"tipo": "video", "titulo": x["titulo"], "sub": f"Akitando · {m['etapa']} · abre fora", "href": x["url"], "fora": True}
              for m in cat["modulos"] for x in m["leituras"] if x["video"]]
    artigos = [{"tipo": "artigo", "titulo": f"{a['id']} · {a['titulo']}",
                "sub": ("seu texto escrito" if a["escrito"] else "por escrever")
                + (f" · {len(cat['docs'][a['id']])} fonte(s) oficial(is)" if a["id"] in cat["docs"] else ""),
                "href": f"/estudar/aula/{a['id']}?passo=2", "fora": False}
               for a in est["assuntos"].values() if a["escrito"] or a["id"] in cat["docs"]]
    labs = [{"tipo": "lab", "titulo": l["titulo"],
             "sub": ("no navegador" if l["tipo"] == "navegador" else "no notebook") + " · " + NIVEL_ROT.get(l["nivel"], l["nivel"])
             + " · " + ", ".join(l["assuntos"]), "href": f"/estudar/lab/{l['id']}", "fora": False} for l in cat["laboratorios"]]
    return [x for x in videos + artigos + labs if tipo == "todos" or x["tipo"] == tipo]
