// Guarda global (ADR 0031, N3): toda rota exige sessão, menos as marcadas com @Publico().
// Em POST, PUT, PATCH e DELETE, também o código CSRF da sessão no cabeçalho X-CSRF-Token.
// @Papeis("dono") e @PodeAprovar() limitam a rota pelo papel, como no FastAPI.
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { iguaisEmTempoConstante } from "./cripto.js";
import { METODOS_QUE_MUDAM } from "./protecao.middleware.js";
import { type SessaoAtiva, SessoesService } from "./sessoes.service.js";
import type { PapelId } from "./usuarios.service.js";

export const COOKIE_SESSAO = "central_sessao";
const PUBLICO = "central:publico";
const PAPEIS = "central:papeis";
const PODE_APROVAR = "central:pode-aprovar";

export const Publico = () => SetMetadata(PUBLICO, true);
export const Papeis = (...papeis: PapelId[]) => SetMetadata(PAPEIS, papeis);
export const PodeAprovar = () => SetMetadata(PODE_APROVAR, true);

export type PedidoComSessao = Request & { sessao?: SessaoAtiva };

/** Lê um cookie do cabeçalho sem dependência nova; valores fora do formato do token são ignorados. */
export function lerCookie(cabecalho: string | undefined, nome: string): string | undefined {
  for (const parte of (cabecalho ?? "").split(";")) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i).trim() === nome) {
      const v = parte.slice(i + 1).trim();
      return /^[A-Za-z0-9_-]{20,100}$/.test(v) ? v : undefined;
    }
  }
  return undefined;
}

@Injectable()
export class SegurancaGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SessoesService) private readonly sessoes: SessoesService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const alvos = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLICO, alvos)) return true;

    const req = ctx.switchToHttp().getRequest<PedidoComSessao>();
    const s = await this.sessoes.ler(lerCookie(req.headers.cookie, COOKIE_SESSAO));
    if (!s) throw new UnauthorizedException({ erro: "Entre de novo: a sessão acabou ou não existe." });
    req.sessao = s;

    if (METODOS_QUE_MUDAM.has(req.method)) {
      const enviado = req.headers["x-csrf-token"];
      if (typeof enviado !== "string" || !iguaisEmTempoConstante(enviado, s.csrf)) {
        throw new ForbiddenException({ erro: "Pedido expirado ou de outra página. Recarregue e tente de novo." });
      }
    }
    const papeis = this.reflector.getAllAndOverride<PapelId[] | undefined>(PAPEIS, alvos);
    if (papeis && !papeis.includes(s.papel as PapelId)) throw new ForbiddenException({ erro: "O seu papel não permite isso." });
    if (this.reflector.getAllAndOverride<boolean>(PODE_APROVAR, alvos) && !s.pode_aprovar) {
      throw new ForbiddenException({ erro: "O seu papel não pode aprovar." });
    }
    return true;
  }
}
