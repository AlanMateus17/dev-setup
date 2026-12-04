// Perfis e conforto por pessoa (ADR 0031, N5), só pelo Prisma.
import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { SessaoAtiva } from "../seguranca/sessoes.service.js";
import { type Eu, EuSchema, type MudarEu, PERFIS } from "./eu.schema.js";

const PADRAO = { perfis: [] as string[], modo_simples: true, texto_maior: false, alto_contraste: false, boas_vindas: null as Date | null };

@Injectable()
export class EuService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async ler(s: SessaoAtiva): Promise<Eu> {
    const c = (await this.prisma.conforto.findUnique({ where: { usuario_id: s.usuario_id } })) ?? PADRAO;
    return EuSchema.parse({
      usuario: s.nome,
      papel: s.papel,
      pode_aprovar: s.pode_aprovar,
      // Na ordem fixa da tela, qualquer que seja a ordem em que a pessoa escolheu.
      perfis: PERFIS.filter((p) => c.perfis.includes(p)),
      modo_simples: c.modo_simples,
      texto_maior: c.texto_maior,
      alto_contraste: c.alto_contraste,
      boas_vindas_feitas: c.boas_vindas !== null,
    });
  }

  /** Grava só o que veio; devolve os nomes dos campos que mudaram (para a auditoria, sem valores pessoais). */
  async mudar(s: SessaoAtiva, m: MudarEu, agora: Date = new Date()): Promise<string[]> {
    const { boas_vindas_feitas, ...resto } = m;
    await this.prisma.conforto.upsert({
      where: { usuario_id: s.usuario_id },
      create: { usuario_id: s.usuario_id, ...resto, boas_vindas: boas_vindas_feitas ? agora : null, atualizado: agora },
      update: { ...resto, atualizado: agora },
    });
    // Boas-vindas feitas não voltam e guardam a primeira data.
    if (boas_vindas_feitas) {
      await this.prisma.conforto.updateMany({ where: { usuario_id: s.usuario_id, boas_vindas: null }, data: { boas_vindas: agora } });
    }
    return Object.keys(m).sort();
  }
}
