// Contratos das receitas, aprovações e execuções (ADR 0031, N4).
import { z } from "zod";

export const PedidoSchema = z
  .object({
    receita: z.string().min(1).max(60),
    campos: z.record(z.string(), z.string().max(2000)).optional(),
    opcoes: z.array(z.string().max(60)).max(20).optional(),
    subcomando: z.string().max(60).nullable().optional(),
  })
  .strict()
  .meta({ id: "PedidoReceita" });

export const RodarSchema = z
  .object({
    execucao: z.string().optional().describe("id da execução, quando já começou"),
    aprovacao: z.string().optional().describe("id da aprovação, quando o nível é pede-ok e espera alguém dizer sim"),
  })
  .strict()
  .meta({ id: "Rodar" });

export const DecisaoSchema = z
  .object({
    acao: z.enum(["aprovar", "recusar"]),
    confirmacao: z.string().max(60).optional().describe("nas receitas de confirmação dupla, repita o primeiro argumento (ex.: o número do PR)"),
  })
  .strict()
  .meta({ id: "Decisao" });

export const ExecucaoSchema = z
  .object({
    id: z.string(),
    receita: z.string(),
    linhas: z.array(z.string()).describe("linhas novas desde a posição pedida"),
    fim: z.boolean(),
    codigo: z.number().int().nullable(),
    desde: z.number().int().describe("mande este número no próximo pedido para receber só o que é novo"),
  })
  .strict()
  .meta({ id: "Execucao" });
