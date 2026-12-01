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


def niveis_por_assunto(con, cat: dict) -> dict[str, int]:
    """Nível 0–4 de cada assunto do mapa: o nível do módulo do currículo que cobre esse assunto (dominio.topico = id do módulo)."""
    por_modulo = {r["topico"]: r["nivel"] for r in con.execute("SELECT topico, nivel FROM dominio")}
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
