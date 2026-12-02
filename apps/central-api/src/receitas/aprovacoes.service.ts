// Aprovações (ADR 0023, mantida na ADR 0031, N4): o que é "pede-ok" espera alguém com o papel certo dizer sim.
// Uso único e com validade: só uma decisão vence, e só antes de expirar. As mesmas regras do banco.py.
import { randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { Aprovacao } from "../../gerado/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { Pedido } from "./allowlist.js";

@Injectable()
export class AprovacoesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** pedido = {campos, opcoes, subcomando}: na hora de aprovar, a allowlist é conferida de novo com ele. */
  async criar(organizacao_id: number, receita: string, args: string[], pedido_por: number | null, origem: string, validadeMin: number, pedido: Omit<Pedido, "receita">): Promise<string> {
    const id = randomBytes(6).toString("hex");
    const agora = new Date();
    await this.prisma.aprovacao.create({
      data: {
        id, organizacao_id, receita, args, pedido_por, origem, criado: agora,
        expira: new Date(agora.getTime() + validadeMin * 60_000),
        pedido: { campos: pedido.campos ?? {}, opcoes: pedido.opcoes ?? [], subcomando: pedido.subcomando ?? null } as object,
      },
    });
    return id;
  }

  async expirar(): Promise<number> {
    const r = await this.prisma.aprovacao.updateMany({ where: { estado: "pendente", expira: { lt: new Date() } }, data: { estado: "expirada" } });
    return r.count;
  }

  async pendentes(organizacao_id: number): Promise<Aprovacao[]> {
    await this.expirar();
    return this.prisma.aprovacao.findMany({ where: { organizacao_id, estado: "pendente" }, orderBy: { criado: "asc" } });
  }

  async buscar(id: string, organizacao_id: number): Promise<Aprovacao | null> {
    return this.prisma.aprovacao.findFirst({ where: { id, organizacao_id } });
  }

  /** Uso único: só uma decisão vence, e só dentro da validade. Devolve a aprovação decidida ou null. */
  async decidir(id: string, organizacao_id: number, usuario_id: number, aprovar: boolean): Promise<Aprovacao | null> {
    const agora = new Date();
    const r = await this.prisma.aprovacao.updateMany({
      where: { id, organizacao_id, estado: "pendente", expira: { gte: agora } },
      data: { estado: aprovar ? "aprovada" : "recusada", decidido_por: usuario_id, decidido_em: agora },
    });
    return r.count === 1 ? this.prisma.aprovacao.findUnique({ where: { id } }) : null;
  }

  /** A execução não começou (sem vaga): a aprovação volta a pendente, para não se perder. */
  async devolver(id: string): Promise<void> {
    await this.prisma.aprovacao.updateMany({
      where: { id, estado: "aprovada", execucao_id: null },
      data: { estado: "pendente", decidido_por: null, decidido_em: null },
    });
  }

  async ligarExecucao(id: string, execucao_id: string): Promise<void> {
    await this.prisma.aprovacao.update({ where: { id }, data: { execucao_id } });
  }
}
