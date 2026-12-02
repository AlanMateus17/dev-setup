// Auditoria encadeada e assinada (ADR 0023, mantida na ADR 0031) no Postgres, pelo Prisma.
// Cada linha leva o HMAC da anterior; a âncora fora do banco diz qual é a última. Quem mexe no banco sem a chave é pego.
import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { type CamposAuditoria, cortar, hashAuditoria, INICIO_CORRENTE, isoLocal } from "./cripto.js";
import { type LinhaAuditoria, verificarCorrente } from "./corrente.js";
import { chaveAuditoria, chaveExiste, gravarAncora, lerAncora } from "./segredos.js";

/** Número fixo da trava do Postgres (pg_advisory_xact_lock): uma gravação de auditoria por vez, como o BEGIN IMMEDIATE do SQLite. */
const TRAVA_AUDITORIA = 31_0023;
const CONFIG_ASSINADA = "auditoria_assinada_desde";

export type Evento = {
  origem?: string;
  organizacao_id?: number | null;
  usuario_id?: number | null;
  alvo?: string;
  nivel?: string;
  resultado?: string;
};

@Injectable()
export class AuditoriaService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Grava a linha e a âncora dentro da mesma trava: a âncora nunca fica para trás nem passa à frente do banco. */
  async auditar(acao: string, e: Evento = {}): Promise<number> {
    const chave = chaveAuditoria();
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 AS ok FROM pg_advisory_xact_lock(${TRAVA_AUDITORIA})`;
        const ult = await tx.auditoria.findFirst({ orderBy: { id: "desc" }, select: { hash: true } });
        const anterior = ult?.hash ?? INICIO_CORRENTE;
        const campos: CamposAuditoria = {
          quando: isoLocal(),
          organizacao_id: e.organizacao_id ?? null,
          usuario_id: e.usuario_id ?? null,
          origem: (e.origem ?? "web").toWellFormed(),
          acao: acao.toWellFormed(),
          alvo: cortar(e.alvo ?? ""),
          nivel: (e.nivel ?? "").toWellFormed(),
          resultado: cortar(e.resultado ?? ""),
        };
        const hash = hashAuditoria(anterior, campos, 2, chave);
        const linha = await tx.auditoria.create({ data: { ...campos, hash_anterior: anterior, hash, assinatura: 2 } });
        const min = await tx.auditoria.aggregate({ _min: { id: true }, where: { assinatura: 2 } });
        const primeiro = min._min.id ?? linha.id;
        await tx.config.upsert({ where: { chave: CONFIG_ASSINADA }, create: { chave: CONFIG_ASSINADA, valor: String(primeiro) }, update: {} });
        gravarAncora({ ultimo: linha.id, hash, primeiro }, chave);
        return linha.id;
      },
      { timeout: 15_000, maxWait: 15_000 },
    );
  }

  /** A corrente inteira contra a âncora assinada: [íntegra, id da primeira linha com problema]. */
  async verificar(): Promise<[boolean, number | null]> {
    const linhas = (await this.prisma.auditoria.findMany({ orderBy: { id: "asc" } })) as LinhaAuditoria[];
    const cfg = await this.prisma.config.findUnique({ where: { chave: CONFIG_ASSINADA } });
    const chave = chaveExiste() ? chaveAuditoria() : null;
    return verificarCorrente(linhas, { chave, ancora: chave ? lerAncora(chave) : null, assinadaDesde: cfg ? Number(cfg.valor) : null });
  }

  /** Conferência barata (só a última linha contra a âncora), para telas que abrem o tempo todo. */
  async resumo(): Promise<boolean> {
    if (!chaveExiste()) return (await this.prisma.config.findUnique({ where: { chave: CONFIG_ASSINADA } })) === null;
    const ancora = lerAncora(chaveAuditoria());
    const ult = await this.prisma.auditoria.findFirst({ orderBy: { id: "desc" }, select: { id: true, hash: true } });
    return !!ancora && !!ult && ancora.ultimo === ult.id && ancora.hash === ult.hash;
  }

  async ultimas(n = 50) {
    return this.prisma.auditoria.findMany({
      orderBy: { id: "desc" },
      take: Math.min(Math.max(n, 1), 200),
      select: { id: true, quando: true, origem: true, acao: true, alvo: true, nivel: true, resultado: true, usuario_id: true },
    });
  }
}
