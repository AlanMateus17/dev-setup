// Contratos de "quem sou eu" (ADR 0031, itens 1 e 2; fase N5): perfis escolhidos nas Boas-vindas e conforto de leitura.
// Valem por pessoa, em qualquer aparelho.
import { z } from "zod";

export const PERFIS = ["estudar", "ensinar", "negocio", "vida"] as const;
export const PerfilSchema = z.enum(PERFIS).describe("estudar, ensinar, negocio (cuidar de um negócio) ou vida (organizar a vida)");

export const EuSchema = z
  .object({
    usuario: z.string().describe("nome de quem entrou"),
    papel: z.enum(["dono", "leitor", "bot"]).describe("o que essa pessoa pode fazer"),
    pode_aprovar: z.boolean().describe("pode aprovar pedidos que esperam um ok"),
    perfis: z.array(PerfilSchema).describe("áreas que a tela inicial mostra"),
    modo_simples: z.boolean().describe("só o essencial em cada tela (ligado por padrão)"),
    texto_maior: z.boolean().describe("letras maiores em tudo"),
    alto_contraste: z.boolean().describe("preto no branco, bordas fortes"),
    boas_vindas_feitas: z.boolean().describe("já passou pelas Boas-vindas"),
  })
  .strict()
  .meta({ id: "Eu" });

export const MudarEuSchema = z
  .object({
    // Sem repetir e com pelo menos um: a tela inicial precisa de alguma área.
    perfis: z
      .array(PerfilSchema)
      .min(1)
      .max(PERFIS.length)
      .refine((l) => new Set(l).size === l.length, "perfil repetido")
      .optional(),
    modo_simples: z.boolean().optional(),
    texto_maior: z.boolean().optional(),
    alto_contraste: z.boolean().optional(),
    boas_vindas_feitas: z.literal(true).optional().describe("marca as Boas-vindas como feitas (não volta para false)"),
  })
  .strict()
  .refine((o) => Object.keys(o).length > 0, "mande pelo menos um campo")
  .meta({ id: "MudarEu" });

export type Eu = z.infer<typeof EuSchema>;
export type MudarEu = z.infer<typeof MudarEuSchema>;
