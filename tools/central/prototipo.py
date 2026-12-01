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
REQUISITOS = RAIZ / "docs" / "central" / "requisitos.md"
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
        eco = _ler("data/ecossistema.json")
        telas = _ler("data/central-telas.json")
        livros = _ler("data/livros.json")
        custos = _ler("data/custos.json")
        biblioteca = _ler("data/biblioteca.json")
        ferramentas = _ler("data/ferramentas.json")
        implantacao = _ler("data/implantacao.json")
        rapida = _ler("data/implantacao-rapida.json")
        empresas = _ler("data/empresas.json")
        kitsites = _ler("data/kitsites.json")
        vigia = _ler("data/vigia.json")
        investimentos = _ler("data/investimentos.json")
        recursos = _ler("data/recursos.json")
        recrutador = _ler("data/recrutador/formatos.json")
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
                "ler": m.get("ler", []), "assistir": [{"plataforma": a.get("plataforma", ""), "titulo": a.get("titulo", ""), "url": a.get("url", "")}
                                                      for a in m.get("assistir", [])],
                "trimestre": m.get("trimestre", 0), "profundidade": m.get("profundidade", ""),
                "leituras": [{"titulo": akita[s]["titulo"], "url": akita[s]["url"], "video": akita[s]["video"],
                              "min": max(1, round(akita[s].get("palavras", 0) / 200))}
                             for s in m.get("akita_posts", []) if s in akita]}
               for m in curriculo["modulos"]]

    docs: dict[str, list] = {}
    for f in fontes:
        for a in f.get("assuntos", []):
            docs.setdefault(a, []).append({"titulo": f["titulo"], "licenca": f.get("licenca", ""), "url": f["repo"]})

    ofertas = [{"id": o["id"], "nome": o["nome"], "frente": o.get("frente", ""), "onda": o["onda"],
                "estagio": o.get("estagio", ""), "proximo": o.get("proximo_passo", ""), "metrica": o.get("metrica", "")}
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
        "materiais": {"entrada_celular": materiais["entrada_celular"], "varredura": materiais["varredura"],
                      "destinos": [{k: d[k] for k in ("id", "nome", "pasta", "exemplos", "ia_nuvem", "regra", "sinais", "ordem")}
                                   for d in materiais["destinos"]]},
        "receitas": {"total": len(central["receitas"]), "por_nivel": dict(sorted(niveis.items())),
                     "lista": {n: {"area": r["area"], "nivel": r["nivel"], "descricao": r.get("descricao", ""),
                                   "celular": bool(r.get("celular"))} for n, r in sorted(central["receitas"].items())
                               if r["nivel"] != "proibido"}},
        "camadas": [{"id": c["id"], "titulo": c["titulo"], "ponte": c.get("ponte", "")} for c in eco["camadas"]],
        "blocos": [{"id": b["id"], "camada": b["camada"], "rotulo": b["rotulo"].replace("|", " "), "descricao": b.get("descricao", ""),
                    "futuro": bool(b.get("futuro")), "conta": bool(b.get("conta"))} for b in eco["blocos"]],
        "fluxos": [{"id": f["id"], "titulo": f["titulo"], "passos": [{"bloco": p["bloco"], "descricao": p["descricao"]} for p in f["passos"]]}
                   for f in eco["fluxos"]],
        "telas": telas["destinos"],
        "papeis": telas["papeis"],
        "transversais": telas["transversais"],
        "rf": telas["requisitos_funcionais"],
        "rnf": telas["requisitos_nao_funcionais"],
        "ideias": telas["ideias"],
        "cobertura": telas["cobertura"],
        "elementos_comuns": telas["elementos_comuns"],
        "livros": [{"id": l["id"], "titulo": l["titulo"], "subtitulo": l.get("subtitulo", "")} for l in livros["livros"]],
        "livros_estado": livros["estado"],
        "biblioteca": {"regra": biblioteca["regra"], "livros": [
            {"titulo": l["titulo"], "autor": l.get("autor", ""), "situacao": l.get("situacao", ""),
             "assuntos": [a["etapa"] for a in l.get("assuntos", [])]} for l in biblioteca["livros"]]},
        "recrutador": {"escala": recrutador["escala"], "pronto": recrutador["pronto"],
                       "formatos": [{"id": f["id"], "nome": f["nome"], "estilo": f.get("estilo", ""), "mercado": f.get("mercado", "")}
                                    for f in recrutador["formatos"]]},
        "ferramentas": [{"id": f["id"], "nome": f["nome"], "grupo": f.get("grupo", ""), "tipo": f.get("tipo", ""), "perfil": f.get("perfil", ""),
                         "decisao": f.get("decisao", "normal"), "obrigatoria": bool(f.get("obrigatoria"))} for f in ferramentas["ferramentas"]],
        "implantacao": [{"id": f["id"], "titulo": f["titulo"], "passos": len(f["passos"]),
                         "minutos": sum(x.get("tempo_min", 0) for x in f["passos"])} for f in implantacao["fases"]],
        "rapida": {"objetivo": rapida["objetivo"], "regra": rapida["regra"],
                   "sessoes": [{"id": x["id"], "titulo": x["titulo"], "minutos": x.get("minutos", 0)} for x in rapida["sessoes"]]},
        "empresas": [{"id": e["id"], "nome": e["nome"], "estado": e.get("estado", ""), "etapa": e.get("etapa", 0), "faz": e.get("faz", ""),
                      "para_quem": e.get("para_quem", "")} for e in empresas["empresas"]],
        "kitsites": {"pacotes": [{"id": k["id"], "nome": k["nome"], "inclui": k["inclui"]} for k in kitsites["pacotes"]],
                     "entrega": kitsites["checklist_entrega"], "relatorio": kitsites["relatorio"]},
        "vigia": len(vigia["sites"]),
        # Investimentos: só o nome das classes e quantas regras há. Nenhum valor, meta ou carteira sai daqui (Segurança).
        "investimentos": {"aviso": investimentos["aviso"], "classes": [c["nome"] for c in investimentos["classes"]],
                          "regras": len(investimentos["regras"])},
        "recursos": {"auditado_em": recursos["auditado_em"], "rotas": [{"tarefa": r["tarefa"], "primaria": r["primaria"], "reserva": r.get("reserva", ""),
                                                                         "portao": r.get("portao", "")} for r in recursos["rotas"]]},
        "custos": [{"item": i["item"], "hoje": i.get("hoje", ""), "decisao": i.get("decisao", ""), "motivo": i.get("motivo", "")}
                   for i in custos["itens"]],
    }


def texto(dados: dict) -> str:
    return CABECALHO + "window.DADOS=" + json.dumps(dados, ensure_ascii=False, sort_keys=True,
                                                    separators=(",", ":")) + ";\n"


def requisitos(d: dict) -> str:
    """Matriz de requisitos da Central: tela × camadas × receitas × fluxos, e o que cada papel exige."""
    cam = {c["id"]: c["titulo"] for c in d["camadas"]}
    flx = {f["id"]: f["titulo"] for f in d["fluxos"]}
    nblocos = {}
    for b in d["blocos"]:
        nblocos[b["camada"]] = nblocos.get(b["camada"], 0) + 1
    rec = d["receitas"]["lista"]
    linhas = ["<!-- Arquivo GERADO por tools/central/prototipo.py a partir de data/central-telas.json, data/ecossistema.json e data/central.json. Edite os dados, não este arquivo. -->",
              "", "# Requisitos da Minha AMtech", "",
              "[← Central](README.md) · Decisão: [ADR 0028](../adr/0028-marca-amtech-e-mapa-de-requisitos-da-central.md) · Protótipo: [prototipo/index.html](prototipo/index.html)", "",
              f"Cada uma das {len(d['camadas'])} camadas, {len(rec)} receitas permitidas e {len(d['fluxos'])} fluxos do setup tem uma tela. O teste falha se algo ficar de fora.", "",
              "## Telas", "", "| Tela | Trabalho que resolve | Camadas (blocos) | Receitas | Jornadas |", "|---|---|---|---|---|"]
    for t in d["telas"]:
        camadas = "<br>".join(f"{cam[c]} ({nblocos.get(c, 0)})" for c in t["camadas"]) or "resumo de todas"
        receitas = ", ".join(f"`{r}`" for r in t["receitas"]) or "—"
        fluxos = "<br>".join(flx[f] for f in t["fluxos"]) or "—"
        linhas.append(f"| **{t['nome']}** | {t['trabalho']} | {camadas} | {receitas} | {fluxos} |")
    marca = {"pronto": "✅", "parcial": "◐", "falta": "○"}
    linhas += ["", "## Páginas e elementos", "", "✅ pronto (v1 ou protótipo) · ◐ parcial · ○ falta", "", "| Página | Elementos |", "|---|---|"]
    for t in d["telas"] + d["transversais"]:
        linhas.append(f"| **{t['nome']}** | " + "<br>".join(f"{marca[e['estado']]} {e['nome']}" for e in t["elementos"]) + " |")
    linhas += ["", "Elementos comuns a todas as páginas: " + "; ".join(d["elementos_comuns"]) + ".",
               "", "## Requisitos funcionais", "", "| ID | Grupo | Requisito | Estado | Fase |", "|---|---|---|---|---|"]
    for r in d["rf"]:
        linhas.append(f"| {r['id']} | {r['grupo']} | {r['texto']} | {marca[r['estado']]} {r['estado']} | {r['fase']} |")
    linhas += ["", "## Requisitos não funcionais", "", "| ID | Tipo | Requisito | Meta | Estado |", "|---|---|---|---|---|"]
    for r in d["rnf"]:
        linhas.append(f"| {r['id']} | {r['tipo']} | {r['requisito']} | {r['meta']} | {marca[r['estado']]} {r['estado']} |")
    nomes_nivel = {"agora": "Já existe no mercado, dá para adotar agora", "2027": "Avançado, possível em 2027", "futuro": "Futurista (3 a 5 anos)"}
    destino = {t["id"]: t["nome"] for t in d["telas"]}
    linhas += ["", "## Ideias (fora do plano até você aprovar)", "",
               "Cada ideia nasce **proposta**. Só entra no plano em vigor quando o Alan aprovar: aí ganha estado \"aprovada\", uma fase e requisitos (veto do PO).", ""]
    for nivel, titulo in nomes_nivel.items():
        linhas += [f"### {titulo}", "", "| ID | Ideia | Tela | Usa o que já existe | Regra | Responsável | Custo | Estado |", "|---|---|---|---|---|---|---|---|"]
        for x in (x for x in d["ideias"] if x["nivel"] == nivel):
            dep = f"<br>Depende de: {', '.join(x['depende'])}" if x.get("depende") else ""
            linhas.append(f"| {x['id']} | **{x['nome']}**<br>{x['o_que']} | {destino[x['destino']]} | {', '.join(x['usa'])} | {x['regra']}{dep} | {x['papel']} | {x['custo']} | {x['estado']} |")
        linhas.append("")
    nome_tela = {t["id"]: t["nome"] for t in d["telas"] + d["transversais"]}
    linhas += ["", "## Módulos e dados do setup na Central", "",
               "Cada pasta de `tools/` e cada `data/*.json` que o protótipo não lê direto aparece numa tela, ou diz por que fica fora. O teste falha se um novo ficar sem.", "",
               "| Módulo ou dado | Tela | Aba ou motivo |", "|---|---|---|"]
    for k, v in sorted(d["cobertura"].items()):
        linhas.append(f"| `{k}` | {nome_tela[v['tela']] if 'tela' in v else '— (fora)'} | {v.get('aba', '') if 'tela' in v else v['fora']} |")
    linhas += ["", "## O que cada papel exige da Central", "", "| Papel | Requisito | No protótipo | O que falta |", "|---|---|---|---|"]
    for p in d["papeis"]:
        linhas.append(f"| {p['papel']} | {p['requisito']} | {p['prototipo']} | {p['falta']} |")
    linhas += ["", "## Receitas por nível", "", "| Nível | Receitas |", "|---|---|"]
    for nivel in ("automatico", "avisa", "pede-ok", "so-terminal"):
        nomes = [n for n, r in rec.items() if r["nivel"] == nivel]
        linhas.append(f"| {nivel} | {', '.join(f'`{n}`' for n in nomes)} |")
    linhas.append(f"| proibido | {d['receitas']['por_nivel'].get('proibido', 0)} receitas, que não aparecem na Central nem nos dados do protótipo |")
    return "\n".join(linhas) + "\n"


def main(argv: list[str]) -> int:
    d = montar()
    saidas = {SAIDA: texto(d), REQUISITOS: requisitos(d)}
    if "--check" in argv:
        velhos = [p for p, novo in saidas.items() if (p.read_text(encoding="utf-8") if p.exists() else "") != novo]
        if velhos:
            print("desatualizado: " + ", ".join(str(p.relative_to(RAIZ)) for p in velhos) + "; rode python3 tools/central/prototipo.py")
            return 1
        print("protótipo e requisitos da Minha AMtech: em dia")
        return 0
    for p, novo in saidas.items():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(novo, encoding="utf-8")
        print(f"gravado {p.relative_to(RAIZ)} ({len(novo) // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
