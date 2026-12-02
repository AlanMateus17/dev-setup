// Sessões (ADR 0031, N3): o navegador guarda só o token; o banco guarda o SHA-256 dele, como no Python.
import { Inject, Injectable } from "@nestjs/common";
import type { Usuario } from "../../gerado/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { sha256Hex, tokenAleatorio } from "./cripto.js";

export const SESSAO_OCIOSA_MS = 12 * 60 * 60 * 1000;
export const SESSAO_MAXIMA_MS = 7 * 24 * 60 * 60 * 1000;

export type SessaoAtiva = {
  token_hash: string;
  usuario_id: number;
  organizacao_id: number;
  csrf: string;
  nome: string;
  papel: string;
  pode_aprovar: boolean;
  /** O nível mais alto que o papel pode pedir (automatico, avisa ou pede-ok). */
  nivel_max: string;
};

@Injectable()
export class SessoesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async criar(u: Pick<Usuario, "id" | "organizacao_id">, ip = "", quando: Date = new Date()): Promise<{ token: string; csrf: string }> {
    const token = tokenAleatorio(), csrf = tokenAleatorio();
    await this.prisma.sessao.create({
      data: { token_hash: sha256Hex(token), usuario_id: u.id, organizacao_id: u.organizacao_id, csrf, criada: quando, ultimo_uso: quando, ip: ip.slice(0, 100) },
    });
    return { token, csrf };
  }

  /** A sessão se o token valer; ociosa há mais de 12 h ou criada há mais de 7 dias é apagada e conta como sem sessão. */
  async ler(token: string | undefined, quando: Date = new Date()): Promise<SessaoAtiva | null> {
    if (!token) return null;
    const s = await this.prisma.sessao.findUnique({
      where: { token_hash: sha256Hex(token) },
      include: { usuario: { include: { papel_ref: true } } },
    });
    if (!s || !s.usuario.ativo) return null;
    const agora = quando.getTime();
    if (agora - s.ultimo_uso.getTime() > SESSAO_OCIOSA_MS || agora - s.criada.getTime() > SESSAO_MAXIMA_MS) {
      await this.prisma.sessao.deleteMany({ where: { token_hash: s.token_hash } });
      return null;
    }
    await this.prisma.sessao.update({ where: { token_hash: s.token_hash }, data: { ultimo_uso: quando } });
    return {
      token_hash: s.token_hash,
      usuario_id: s.usuario_id,
      organizacao_id: s.organizacao_id,
      csrf: s.csrf,
      nome: s.usuario.nome,
      papel: s.usuario.papel,
      pode_aprovar: s.usuario.papel_ref.pode_aprovar,
      nivel_max: s.usuario.papel_ref.nivel_max,
    };
  }

  async encerrar(token: string | undefined): Promise<void> {
    if (token) await this.prisma.sessao.deleteMany({ where: { token_hash: sha256Hex(token) } });
  }
}
