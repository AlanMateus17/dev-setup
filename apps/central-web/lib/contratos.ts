// Contratos do motor (apps/central-api) que a tela usa, em Zod (ADR 0031): toda resposta é conferida antes de virar tela.
// Os nomes e tipos são os do OpenAPI do motor; o teste contratos.test.ts compara com os esquemas de lá.
import { z } from "zod";

export const PERFIS = ["estudar", "ensinar", "negocio", "vida"] as const;
export type Perfil = (typeof PERFIS)[number];

export const SessaoSchema = z.object({
  usuario: z.string(),
  papel: z.enum(["dono", "leitor", "bot"]),
  pode_aprovar: z.boolean(),
  csrf: z.string(),
});
export type Sessao = z.infer<typeof SessaoSchema>;

export const EuSchema = z.object({
  usuario: z.string(),
  papel: z.enum(["dono", "leitor", "bot"]),
  pode_aprovar: z.boolean(),
  perfis: z.array(z.enum(PERFIS)),
  modo_simples: z.boolean(),
  texto_maior: z.boolean(),
  alto_contraste: z.boolean(),
  boas_vindas_feitas: z.boolean(),
});
export type Eu = z.infer<typeof EuSchema>;

export const MudarEuSchema = z
  .object({
    perfis: z.array(z.enum(PERFIS)).min(1).optional(),
    modo_simples: z.boolean().optional(),
    texto_maior: z.boolean().optional(),
    alto_contraste: z.boolean().optional(),
    boas_vindas_feitas: z.literal(true).optional(),
  })
  .strict();
export type MudarEu = z.infer<typeof MudarEuSchema>;

export const AprovacoesSchema = z.object({
  pode_aprovar: z.boolean(),
  pendentes: z.array(
    z.object({
      id: z.string(),
      receita: z.string(),
      descricao: z.string(),
      args: z.unknown(),
      origem: z.string().nullable().optional(),
      criado: z.string(),
      expira: z.string(),
    }),
  ),
});
export type Aprovacoes = z.infer<typeof AprovacoesSchema>;

export const ErroSchema = z.object({ erro: z.string() });
