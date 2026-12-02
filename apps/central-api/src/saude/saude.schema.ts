// Contrato da saúde do motor (ADR 0031, N2). O Zod valida a resposta e gera o esquema do OpenAPI.
import { z } from "zod";

export const SaudeSchema = z
  .object({
    status: z.enum(["ok", "sem-banco"]).describe("ok quando o motor e o banco respondem"),
    banco: z.object({
      ok: z.boolean().describe("o Postgres da Central respondeu a uma consulta pelo Prisma"),
      ms: z.number().int().nonnegative().describe("tempo da consulta em milissegundos"),
    }),
    mensagem: z.string().describe("o que está acontecendo e o que fazer, em português"),
  })
  .strict()
  .meta({ id: "Saude" });

export type Saude = z.infer<typeof SaudeSchema>;
