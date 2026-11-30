#!/usr/bin/env python3
"""Gera os dados do protótipo da Minha AMtech v2 (ADR 0026) a partir de data/*.json.

    python3 tools/central/prototipo.py          # regrava docs/central/prototipo/dados.js
    python3 tools/central/prototipo.py --check  # falha se o dados.js estiver desatualizado (just check e CI)

O protótipo v1 trazia 254 KB de dados copiados à mão em 21/11 e ficou velho (avaliação de 25/11, item 3).
Aqui o catálogo vem sempre dos arquivos de dados; progresso e horas são marcados como exemplo, porque
moram no nucleo.db, que não vai para o Git.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "docs" / "central" / "prototipo" / "dados.js"
CABECALHO = "// Gerado por tools/central/prototipo.py a partir de data/*.json. Não edite à mão.\n"


def _ler(rel: str) -> dict:
    return json.loads((RAIZ / rel).read_text(encoding="utf-8"))


def _secao(id_: str) -> str:
    return id_.split(".")[0]


def montar(raiz: Path = RAIZ) -> dict:
    """Devolve só o que as telas usam; nada de dado pessoal nem de aluno."""
    global RAIZ
    antiga, RAIZ = RAIZ, raiz
    try:
        mapa = _ler("data/professor/mapa-assuntos.json")["assuntos"]
        curriculo = _ler("data/professor/curriculo.json")
        certs = _ler("data/certificacoes.json")["trilhas"]
        portfolio = _ler("data/portfolio.json")
        central = _ler("data/central.json")
        fontes = _ler("data/fontes.json")["documentacoes"]
        akita = {p["slug"]: p for p in _ler("data/akita/indice.json")}
        labs = _ler("data/laboratorios.json")["laboratorios"]
        materiais = _ler("data/materiais.json")
    finally:
        RAIZ = antiga

    trilhas: dict[str, dict] = {}
    for id_, a in mapa.items():
        t = trilhas.setdefault(_secao(id_), {"id": _secao(id_), "assuntos": []})
        t["assuntos"].append({"id": id_, "titulo": a["titulo"], "depende": a.get("depende", []),
                              "escrito": bool(a.get("escrito"))})

    modulos = [{"id": m["id"], "trilha": m["trilha"], "etapa": m.get("etapa", ""), "titulo": m["titulo"],
                "objetivos": m.get("objetivos", [])[:3], "pratica": m.get("pratica", ""),
                "fontes": m.get("fontes", [])[:3], "min": m.get("estimado_min", 0),
                "leituras": [{"titulo": akita[s]["titulo"], "url": akita[s]["url"], "video": akita[s]["video"],
                              "min": max(1, round(akita[s].get("palavras", 0) / 200))}
                             for s in m.get("akita_posts", []) if s in akita]}
               for m in curriculo["modulos"]]

    docs: dict[str, list] = {}
    for f in fontes:
        for a in f.get("assuntos", []):
            docs.setdefault(a, []).append({"titulo": f["titulo"], "licenca": f.get("licenca", ""), "url": f["repo"]})

    ofertas = [{"id": o["id"], "nome": o["nome"], "frente": o.get("frente", ""), "onda": o["onda"],
                "estagio": o.get("estagio", ""), "proximo": o.get("proximo_passo", "")}
               for o in portfolio["ofertas"] if o.get("onda") in (0, 1)]
    ofertas.sort(key=lambda o: (o["onda"], o["id"]))

    niveis: dict[str, int] = {}
    for r in central["receitas"].values():
        niveis[r["nivel"]] = niveis.get(r["nivel"], 0) + 1

    return {
        "trilhas": sorted(trilhas.values(), key=lambda t: (t["id"].startswith("H"), t["id"].lstrip("H").zfill(2))),
        "niveis": curriculo["niveis"],
        "modulos": modulos,
        "certificacoes": [{"nome": t["nome"], "itens": [{"nome": i["nome"], "status": i.get("status", ""),
                                                         "ordem": i.get("ordem", 0)} for i in t["itens"]]}
                          for t in certs],
        "ofertas": ofertas,
        "frentes": portfolio["frentes"],
        "docs": dict(sorted(docs.items())),
        "laboratorios": [{k: lab[k] for k in ("id", "titulo", "tipo", "assuntos", "onde", "nivel", "subir", "conferir", "limpar")}
                         for lab in labs],
        "materiais": {"entrada_celular": materiais["entrada_celular"],
                      "destinos": [{k: d[k] for k in ("id", "nome", "pasta", "exemplos", "ia_nuvem", "regra", "sinais", "ordem")}
                                   for d in materiais["destinos"]]},
        "receitas": {"total": len(central["receitas"]), "por_nivel": dict(sorted(niveis.items()))},
    }


def texto(dados: dict) -> str:
    return CABECALHO + "window.DADOS=" + json.dumps(dados, ensure_ascii=False, sort_keys=True,
                                                    separators=(",", ":")) + ";\n"


def main(argv: list[str]) -> int:
    novo = texto(montar())
    if "--check" in argv:
        atual = SAIDA.read_text(encoding="utf-8") if SAIDA.exists() else ""
        if atual != novo:
            print("docs/central/prototipo/dados.js desatualizado: rode python3 tools/central/prototipo.py")
            return 1
        print("protótipo da Minha AMtech: dados em dia")
        return 0
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(novo, encoding="utf-8")
    print(f"gravado {SAIDA.relative_to(RAIZ)} ({len(novo) // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
