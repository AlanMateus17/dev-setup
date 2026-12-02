// Cofre pela API (ADR 0025, mantida na ADR 0031, N4): só o papel dono. Pelo celular (fora de 127.0.0.1), cada segredo
// pede a senha mestra de novo. A resposta com segredo nunca fica em cache (o middleware manda no-store em tudo).
import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Post, Query, Req, UnauthorizedException } from "@nestjs/common";
import { z } from "zod";
import { AuditoriaService } from "../seguranca/auditoria.service.js";
import { COOKIE_SESSAO, lerCookie, Papeis, type PedidoComSessao } from "../seguranca/guarda.js";
import { CofreService, CofreTrancado, EntradaInexistente, ErroCofre } from "./cofre.service.js";

const Abrir = z.object({ mestre: z.string().max(400), minutos: z.number().int() }).strict().meta({ id: "AbrirCofre" });
const Segredo = z
  .object({ nome: z.string().min(1).max(300), campo: z.enum(["senha", "totp", "notas"]), mestre: z.string().max(400).optional() })
  .strict()
  .meta({ id: "PedirSegredo" });

/** No notebook = pedido feito em 127.0.0.1 ou localhost; pelo Tailscale (celular), o Host é outro. */
function noNotebook(req: PedidoComSessao): boolean {
  const host = (req.headers.host ?? "").toLowerCase();
  const semPorta = host.startsWith("[") ? host.slice(1, host.indexOf("]")) : host.replace(/:\d+$/, "");
  return semPorta === "127.0.0.1" || semPorta === "localhost";
}

@Papeis("dono")
@Controller("api/cofre")
export class CofreController {
  constructor(
    @Inject(CofreService) private readonly cofre: CofreService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
  ) {}

  private token(req: PedidoComSessao): string | undefined {
    return lerCookie(req.headers.cookie, COOKIE_SESSAO);
  }

  @Get()
  estado(@Req() req: PedidoComSessao) {
    const t = this.token(req);
    return {
      indisponivel: this.cofre.indisponivel(),
      aberto: this.cofre.aberto(t),
      minutos_restantes: this.cofre.minutosRestantes(t),
      bloqueado_por_s: this.cofre.bloqueadoPor(),
      no_notebook: noNotebook(req),
    };
  }

  @Post("abrir")
  @HttpCode(200)
  async abrir(@Body() corpo: unknown, @Req() req: PedidoComSessao) {
    const s = req.sessao!;
    const d = Abrir.safeParse(corpo);
    if (!d.success) throw new BadRequestException({ erro: "Mande a senha mestra e o prazo (5, 15, 30 ou 60 minutos)." });
    const motivo = this.cofre.indisponivel();
    if (motivo) throw new BadRequestException({ erro: motivo });
    try {
      await this.cofre.abrir(this.token(req)!, d.data.mestre, d.data.minutos);
    } catch (e) {
      if (!(e instanceof ErroCofre)) throw e;
      await this.auditoria.auditar("cofre.falha", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, resultado: e.message });
      throw new UnauthorizedException({ erro: e.message });
    }
    await this.auditoria.auditar("cofre.aberto", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, resultado: `${d.data.minutos} min` });
    return { aberto: true, minutos_restantes: this.cofre.minutosRestantes(this.token(req)) };
  }

  @Post("trancar")
  @HttpCode(200)
  async trancar(@Req() req: PedidoComSessao) {
    const s = req.sessao!;
    this.cofre.trancar(this.token(req));
    await this.auditoria.auditar("cofre.trancado", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id });
    return { aberto: false };
  }

  @Get("entradas")
  async entradas(@Query("busca") busca: string | undefined, @Req() req: PedidoComSessao) {
    try {
      return { entradas: await this.cofre.entradas(this.token(req), (busca ?? "").slice(0, 80)) };
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  @Get("entrada")
  async entrada(@Query("nome") nome: string | undefined, @Req() req: PedidoComSessao) {
    try {
      return await this.cofre.detalhe(this.token(req), String(nome ?? "").slice(0, 300));
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  @Post("segredo")
  @HttpCode(200)
  async segredo(@Body() corpo: unknown, @Req() req: PedidoComSessao) {
    const s = req.sessao!;
    const d = Segredo.safeParse(corpo);
    if (!d.success) throw new BadRequestException({ erro: "Mande nome e campo (senha, totp ou notas)." });
    const t = this.token(req);
    if (!noNotebook(req) && !this.cofre.confirmar(t, d.data.mestre ?? "")) {
      await this.auditoria.auditar("cofre.confirmacao-falhou", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: d.data.nome });
      throw new ForbiddenException({ erro: "Pelo celular, cada segredo pede a senha mestra de novo, e ela não confere." });
    }
    try {
      const valor = await this.cofre.segredo(t, d.data.nome, d.data.campo);
      // O segredo nunca vai para a auditoria; só qual entrada e qual campo foram lidos.
      await this.auditoria.auditar("cofre.leitura", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: d.data.nome, resultado: d.data.campo });
      return { valor };
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  @Get("o-que-guardar")
  async oQueGuardar(@Req() req: PedidoComSessao) {
    return { itens: await this.cofre.oQueGuardar(this.token(req)) };
  }

  private traduzir(e: unknown): Error {
    if (e instanceof CofreTrancado) return new UnauthorizedException({ erro: e.message });
    if (e instanceof EntradaInexistente) return new NotFoundException({ erro: e.message });
    return e as Error;
  }
}
