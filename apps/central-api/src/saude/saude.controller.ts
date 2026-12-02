import { Controller, Get, Inject, Res } from "@nestjs/common";
import type { Response } from "express";
import { Publico } from "../seguranca/guarda.js";
import type { Saude } from "./saude.schema.js";
import { SaudeService } from "./saude.service.js";

@Publico()
@Controller("api/saude")
export class SaudeController {
  constructor(@Inject(SaudeService) private readonly saude: SaudeService) {}

  /** 200 com motor e banco no ar; 503 quando o banco não responde (para o just validar e monitores). */
  @Get()
  async ver(@Res({ passthrough: true }) res: Response): Promise<Saude> {
    const s = await this.saude.verificar();
    res.status(s.status === "ok" ? 200 : 503);
    return s;
  }
}
