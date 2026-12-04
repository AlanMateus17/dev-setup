// Os contratos da tela seguem os do motor: cada campo daqui existe no esquema Zod de apps/central-api.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AprovacoesSchema, EuSchema, MudarEuSchema, PERFIS, SessaoSchema } from "@/lib/contratos";

// Caminho a partir da pasta do app (o Vitest roda em apps/central-web); new URL com import.meta.url o Vite reescreveria.
const api = (arq: string) => readFileSync(join(process.cwd(), "..", "central-api", "src", arq), "utf8");

describe("contratos iguais aos do motor", () => {
  it.each([
    ["Eu", EuSchema, "eu/eu.schema.ts"],
    ["MudarEu", MudarEuSchema, "eu/eu.schema.ts"],
    ["Sessao", SessaoSchema, "seguranca/seguranca.schema.ts"],
  ] as const)("%s", (_nome, schema, arq) => {
    const fonte = api(arq);
    for (const campo of Object.keys(schema.shape)) expect(fonte, campo).toMatch(new RegExp(`\\b${campo}:`));
  });

  it("os 4 perfis são os mesmos", () => {
    expect(api("eu/eu.schema.ts")).toContain(`[${PERFIS.map((p) => `"${p}"`).join(", ")}]`);
  });

  it("a lista de aprovações traz a descrição em português", () => {
    expect(Object.keys(AprovacoesSchema.shape.pendentes.element.shape)).toContain("descricao");
    expect(api("receitas/receitas.controller.ts")).toMatch(/descricao:/);
  });
});
