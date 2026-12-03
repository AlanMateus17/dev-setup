// Auditoria só para o dono (ADR 0031: o técnico fica em Ajustes › Avançado, visível só ao papel dono).
import { Controller, Get, Inject } from "@nestjs/common";
import { AuditoriaService } from "./auditoria.service.js";
import { Papeis } from "./guarda.js";
import { AuditoriaSchema } from "./seguranca.schema.js";

@Controller("api/auditoria")
export class AuditoriaController {
  constructor(@Inject(AuditoriaService) private readonly auditoria: AuditoriaService) {}

  @Papeis("dono")
  @Get()
  async ver() {
    const [integra, problema_em] = await this.auditoria.verificar();
    return AuditoriaSchema.parse({ integra, problema_em, linhas: await this.auditoria.ultimas(50) });
  }
}
