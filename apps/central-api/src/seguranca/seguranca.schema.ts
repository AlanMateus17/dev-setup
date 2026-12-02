// Contratos da segurança (ADR 0031, N3): validam o que entra e o que sai, e geram o OpenAPI.
import { z } from "zod";

export const LoginSchema = z
  .object({
    // Limites do login antigo (60 e 200); aqui o que passa é recusado em vez de cortado, para não virar outra senha sem aviso.
    usuario: z.string().min(1).max(60).describe("nome de usuário"),
    senha: z.string().min(1).max(200).describe("senha (12 caracteres ou mais)"),
  })
  .strict()
  .meta({ id: "Login" });

export const SessaoSchema = z
  .object({
    usuario: z.string().describe("nome de quem entrou"),
    papel: z.enum(["dono", "leitor", "bot"]).describe("o que essa pessoa pode fazer"),
    pode_aprovar: z.boolean().describe("pode aprovar pedidos que esperam um ok"),
    csrf: z.string().describe("mande no cabeçalho X-CSRF-Token em todo POST, PUT, PATCH e DELETE"),
  })
  .strict()
  .meta({ id: "Sessao" });

export const ErroSchema = z.object({ erro: z.string().describe("o que deu errado, em português") }).strict().meta({ id: "Erro" });

export const AuditoriaSchema = z
  .object({
    integra: z.boolean().describe("a corrente inteira confere com a âncora assinada"),
    problema_em: z.number().int().nullable().describe("id da primeira linha com problema, ou null"),
    linhas: z.array(
      z.object({
        id: z.number().int(),
        quando: z.string(),
        origem: z.string(),
        acao: z.string(),
        alvo: z.string(),
        nivel: z.string(),
        resultado: z.string(),
        usuario_id: z.number().int().nullable(),
      }),
    ),
  })
  .strict()
  .meta({ id: "Auditoria" });

export type Sessao = z.infer<typeof SessaoSchema>;
