// Entrar, ver a sessão e sair (ADR 0031, N3). O cookie é HttpOnly e SameSite=Strict, como no FastAPI.
import { BadRequestException, Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UnauthorizedException } from "@nestjs/common";
import type { Request, Response } from "express";
import { CofreService } from "../cofre/cofre.service.js";
import { AuditoriaService } from "./auditoria.service.js";
import { COOKIE_SESSAO, lerCookie, type PedidoComSessao, Publico } from "./guarda.js";
import { LoginSchema, type Sessao, SessaoSchema } from "./seguranca.schema.js";
import { SESSAO_MAXIMA_MS, type SessaoAtiva, SessoesService } from "./sessoes.service.js";
import { UsuariosService } from "./usuarios.service.js";

function ipDe(req: Request): string {
  return (req.socket.remoteAddress ?? "").replace(/^::ffff:/, "");
}

function resposta(s: Pick<SessaoAtiva, "nome" | "papel" | "pode_aprovar" | "csrf">): Sessao {
  return SessaoSchema.parse({ usuario: s.nome, papel: s.papel, pode_aprovar: s.pode_aprovar, csrf: s.csrf });
}

function opcoesCookie(req: Request) {
  return { httpOnly: true, sameSite: "strict" as const, secure: req.secure, path: "/" };
}

@Controller("api")
export class SessaoController {
  constructor(
    @Inject(UsuariosService) private readonly usuarios: UsuariosService,
    @Inject(SessoesService) private readonly sessoes: SessoesService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
    @Inject(CofreService) private readonly cofre: CofreService,
  ) {}

  @Publico()
  @Post("login")
  @HttpCode(200)
  async entrar(@Body() corpo: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<Sessao> {
    const dados = LoginSchema.safeParse(corpo);
    if (!dados.success) throw new BadRequestException({ erro: "Mande usuario e senha." });
    const { usuario, senha } = dados.data;
    const ip = ipDe(req);
    const u = await this.usuarios.autenticar(usuario, senha);
    if (!u) {
      await this.auditoria.auditar("login.falha", { alvo: usuario, resultado: ip });
      throw new UnauthorizedException({ erro: "Usuário ou senha incorretos (ou bloqueado por 15 min)." });
    }
    const { token } = await this.sessoes.criar(u, ip);
    await this.auditoria.auditar("login.ok", { organizacao_id: u.organizacao_id, usuario_id: u.id, resultado: ip });
    res.cookie(COOKIE_SESSAO, token, { ...opcoesCookie(req), maxAge: SESSAO_MAXIMA_MS });
    const s = await this.sessoes.ler(token);
    if (!s) throw new UnauthorizedException({ erro: "Não deu para abrir a sessão. Tente de novo." });
    return resposta(s);
  }

  @Get("sessao")
  ver(@Req() req: PedidoComSessao): Sessao {
    return resposta(req.sessao!);
  }

  @Post("sair")
  @HttpCode(200)
  async sair(@Req() req: PedidoComSessao, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    const s = req.sessao!;
    const token = lerCookie(req.headers.cookie, COOKIE_SESSAO);
    this.cofre.trancar(token); // sair tranca o cofre desta sessão
    await this.sessoes.encerrar(token);
    await this.auditoria.auditar("logout", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id });
    res.clearCookie(COOKIE_SESSAO, opcoesCookie(req));
    return { ok: true };
  }
}
