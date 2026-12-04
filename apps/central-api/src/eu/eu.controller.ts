// GET e PUT /api/eu (ADR 0031, N5): a tela pede quem é a pessoa, os perfis e o conforto, e grava o que ela mudar.
import { BadRequestException, Body, Controller, Get, Inject, Put, Req } from "@nestjs/common";
import type { PedidoComSessao } from "../seguranca/guarda.js";
import { AuditoriaService } from "../seguranca/auditoria.service.js";
import { type Eu, MudarEuSchema } from "./eu.schema.js";
import { EuService } from "./eu.service.js";

@Controller("api")
export class EuController {
  constructor(
    @Inject(EuService) private readonly eu: EuService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
  ) {}

  @Get("eu")
  ver(@Req() req: PedidoComSessao): Promise<Eu> {
    return this.eu.ler(req.sessao!);
  }

  @Put("eu")
  async mudar(@Body() corpo: unknown, @Req() req: PedidoComSessao): Promise<Eu> {
    const dados = MudarEuSchema.safeParse(corpo);
    if (!dados.success) throw new BadRequestException({ erro: "Escolha pelo menos uma área e mande só os campos de perfis e conforto." });
    const s = req.sessao!;
    const campos = await this.eu.mudar(s, dados.data);
    await this.auditoria.auditar("eu.mudou", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: campos.join(",") });
    return this.eu.ler(s);
  }
}
