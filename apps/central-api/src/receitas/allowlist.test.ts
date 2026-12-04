// N4 (ADR 0031): a allowlist do NestJS decide igual à do Python, pedido por pedido, com o data/central.json de verdade.
// O Python responde ao vivo (tools/central/allowlist.py --montar-lote): mudou o central.json, os dois continuam comparados.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { carregar, ErroAllowlist, montar, type Pedido, raizDoRepositorio, visiveis } from "./allowlist.js";

const dados = carregar();
const AMOSTRAS: unknown[] = [
  "0.2", "H1.2.3", "41", "software", "amtech", "ak-1", "b-aprender", "8", "10", "11", "trabalho", "docs/x.d2", "c2",
  "", "   ", "  0.2  ", "0.2\n", "\n41", "-x", "--qualquer", "a b c", "1 2 3", "0.1 0.2", "$(id)", '0.2"; touch /tmp/x; "',
  "0.2; rm -rf /", "41; rm", "x".repeat(1001), "🔐", "\x1c0.2", "﻿0.2", " 0.2", "0.2\x00", "texto livre com acento é",
  'criar "página" $(id)\nsegunda linha', 5, null, ["0.2"],
];

function pedidos(): Pedido[] {
  const lista: Pedido[] = [{ receita: "nao-existe" }, { receita: "__proto__" }, { receita: "toString" }];
  for (const [receita, r] of Object.entries(dados.receitas)) {
    lista.push({ receita }, { receita, campos: { extra: "x" } }, { receita, subcomando: "inventado" });
    for (const a of r.args ?? []) for (const v of AMOSTRAS) lista.push({ receita, campos: { [a.nome]: v } });
    const validas = [...(r.opcoes ?? []), ...(r.opcoes_pede_ok ?? [])];
    for (const o of [...validas, "--inventada"]) lista.push({ receita, opcoes: [o] });
    if (validas.length > 1) lista.push({ receita, opcoes: validas });
    for (const [sub, refs] of Object.entries(r.subcomandos ?? {})) {
      lista.push({ receita, subcomando: sub });
      for (const v of AMOSTRAS) {
        const campos = Object.fromEntries(refs.map((_, i) => [`sub_${i + 1}`, v]));
        lista.push({ receita, subcomando: sub, campos }, { receita, subcomando: sub, campos, opcoes: validas.slice(0, 1) });
      }
    }
  }
  return lista;
}

function noNest(p: Pedido): { args: string[]; nivel: string } | { erro: true } {
  try {
    const [args, nivel] = montar(dados, p);
    return { args, nivel };
  } catch (e) {
    if (!(e instanceof ErroAllowlist)) throw e;
    return { erro: true };
  }
}

describe("allowlist: NestJS × Python", () => {
  it("cada pedido tem a mesma decisão nos dois (roda ou não, com que argumentos e em que nível)", () => {
    const lista = pedidos();
    const python = JSON.parse(
      execFileSync("python3", ["-I", "tools/central/allowlist.py", "--montar-lote"], {
        cwd: raizDoRepositorio(),
        input: JSON.stringify(lista),
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      }),
    ) as ({ args: string[]; nivel: string } | { erro: string })[];
    expect(python.length).toBe(lista.length);
    const diferentes = lista.flatMap((p, i) => {
      const py = "erro" in python[i] ? { erro: true } : python[i];
      const ts = noNest(p);
      return JSON.stringify(py) === JSON.stringify(ts) ? [] : [{ pedido: p, python: python[i], nest: ts }];
    });
    expect(diferentes.slice(0, 5)).toEqual([]);
    expect(lista.length).toBeGreaterThan(1000);
  });
});

describe("allowlist: casos do test_allowlist.py", () => {
  const m = (p: Pedido) => montar(dados, p);

  it("argumento válido, subcomandos e opções que sobem o nível", () => {
    expect(m({ receita: "colher", campos: { etapa: "0.2" }, opcoes: ["--seco"] })).toEqual([["0.2", "--seco"], "pede-ok"]);
    expect(m({ receita: "agora" })).toEqual([[], "automatico"]);
    expect(m({ receita: "professor", campos: { sub_1: "b-aprender", sub_2: "8" }, subcomando: "nota" })).toEqual([["nota", "b-aprender", "8"], "avisa"]);
    expect(m({ receita: "validar", opcoes: ["--restaurar"] })[1]).toBe("pede-ok");
    expect(m({ receita: "site", campos: { marca: "amtech" }, opcoes: ["--checar"] })).toEqual([["amtech", "--checar"], "automatico"]);
  });

  it("texto livre vai como um argumento só, sem virar opção nem passar do tamanho", () => {
    expect(m({ receita: "pedir", campos: { texto: 'criar "página" $(id)\nsegunda linha' } })).toEqual([['criar "página" $(id) segunda linha'], "avisa"]);
    expect(() => m({ receita: "pedir", campos: { texto: "--opcao-escondida" } })).toThrow(ErroAllowlist);
    expect(() => m({ receita: "pedir", campos: { texto: "x".repeat(1001) } })).toThrow(ErroAllowlist);
  });

  it("injeção, proibidas, só-terminal e campo desconhecido não montam", () => {
    for (const v of ['0.1"; touch /tmp/x; "', "0.2 && id", "$(id)", "`id`", "0.2\nid", "-rf"]) {
      expect(() => m({ receita: "colher", campos: { etapa: v } }), v).toThrow(ErroAllowlist);
    }
    for (const receita of ["senha", "senhas-rodar", "medir", "cofre-abrir", "central", "diag", "vitrine"]) {
      expect(() => m({ receita }), receita).toThrow(ErroAllowlist);
    }
    expect(() => m({ receita: "agora", campos: { empresa: "software", extra: "x" } })).toThrow(ErroAllowlist);
    expect(() => m({ receita: "aprovar", campos: { n: "41; rm" } })).toThrow(ErroAllowlist);
  });

  it("as proibidas não aparecem em nenhuma área", () => {
    const nomes = Object.values(visiveis(dados)).flat().map((x) => x.nome);
    for (const nome of ["senhas-rodar", "cofre-abrir", "medir", "central-usuario"]) expect(nomes).not.toContain(nome);
  });
});

describe("raiz do repositório", () => {
  // O motor compilado roda de dist/src/receitas, um nível abaixo de src/receitas: antes da N5, a conta fixa de "../../../../"
  // apontava para apps/ e o /api/aprovacoes e o /api/rodar davam 500 fora dos testes (achado no ponta a ponta da tela).
  it("acha data/central.json subindo, de src/ e de dist/src/", () => {
    const raiz = raizDoRepositorio();
    expect(existsSync(join(raiz, "data", "central.json"))).toBe(true);
    expect(raizDoRepositorio(join(raiz, "apps", "central-api", "src", "receitas"))).toBe(raiz);
    expect(raizDoRepositorio(join(raiz, "apps", "central-api", "dist", "src", "receitas"))).toBe(raiz);
  });

  it("sem data/central.json acima, diz o que fazer", () => {
    expect(() => raizDoRepositorio(tmpdir())).toThrow(/AMTECH_RAIZ/);
  });
});
