// Usuários e login (ADR 0031, N3): as mesmas regras do Python (banco.salvar_usuario e banco.autenticar).
import { Inject, Injectable } from "@nestjs/common";
import type { Usuario } from "../../gerado/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { confereSenha, hashSenha, SENHA_MINIMA, tokenAleatorio } from "./cripto.js";

export const FALHAS_ATE_BLOQUEIO = 5;
export const BLOQUEIO_MS = 15 * 60 * 1000;
export const PAPEIS = ["dono", "leitor", "bot"] as const;
export type PapelId = (typeof PAPEIS)[number];

@Injectable()
export class UsuariosService {
  /** Confere contra um hash de verdade quando o usuário não existe ou está bloqueado: o tempo de resposta não entrega nada. */
  private readonly hashFalso = hashSenha(tokenAleatorio(16));

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async orgPadrao(): Promise<number> {
    const org = await this.prisma.organizacao.findFirst({ orderBy: { id: "asc" }, select: { id: true } });
    if (!org) throw new Error("o banco da Central está sem organização: rode just central-db migrar");
    return org.id;
  }

  /** Cria ou troca a senha. Trocar a senha derruba todas as sessões daquele usuário. */
  async salvar(nome: string, senha: string, papel: PapelId = "dono"): Promise<number> {
    if (senha.length < SENHA_MINIMA) throw new Error(`a senha precisa de pelo menos ${SENHA_MINIMA} caracteres`);
    if (!PAPEIS.includes(papel)) throw new Error(`papel desconhecido: ${papel}`);
    const org = await this.orgPadrao();
    const senha_hash = await hashSenha(senha);
    return this.prisma.$transaction(async (tx) => {
      const existente = await tx.usuario.findUnique({ where: { organizacao_id_nome: { organizacao_id: org, nome } } });
      if (existente) {
        await tx.usuario.update({
          where: { id: existente.id },
          data: { senha_hash, papel, falhas: 0, bloqueado_ate: null, ativo: true },
        });
        await tx.sessao.deleteMany({ where: { usuario_id: existente.id } });
        return existente.id;
      }
      const novo = await tx.usuario.create({ data: { organizacao_id: org, nome, senha_hash, papel, criado: new Date() } });
      return novo.id;
    });
  }

  /** O usuário se a senha conferir; null se errar, não existir ou estiver bloqueado (5 erros = 15 min). */
  async autenticar(nome: string, senha: string, quando: Date = new Date()): Promise<Usuario | null> {
    const u = await this.prisma.usuario.findFirst({ where: { nome, ativo: true }, orderBy: { id: "asc" } });
    if (!u || (u.bloqueado_ate && u.bloqueado_ate > quando)) {
      await confereSenha(senha, await this.hashFalso);
      return null;
    }
    if (await confereSenha(senha, u.senha_hash)) {
      await this.prisma.usuario.update({ where: { id: u.id }, data: { falhas: 0, bloqueado_ate: null } });
      return u;
    }
    const falhas = u.falhas + 1;
    const bloqueia = falhas >= FALHAS_ATE_BLOQUEIO;
    await this.prisma.usuario.update({
      where: { id: u.id },
      data: { falhas: bloqueia ? 0 : falhas, bloqueado_ate: bloqueia ? new Date(quando.getTime() + BLOQUEIO_MS) : null },
    });
    return null;
  }
}
