import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { SaudeSchema, type Saude } from "./saude.schema.js";

@Injectable()
export class SaudeService {
  constructor(@Inject(PrismaService) private readonly prisma: Pick<PrismaService, "$queryRaw">) {}

  /** Consulta o banco e devolve os dados da saúde; quem decide o código HTTP é o controller. */
  async verificar(): Promise<Saude> {
    const inicio = performance.now();
    let ok = true;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // O erro do driver pode trazer host e usuário: não vai para a resposta.
      ok = false;
    }
    const ms = Math.round(performance.now() - inicio);
    return SaudeSchema.parse({
      status: ok ? "ok" : "sem-banco",
      banco: { ok, ms },
      mensagem: ok
        ? "Motor e banco da Central no ar."
        : "O banco da Central não respondeu. Suba com just ligar e confira com just central-db estado.",
    });
  }
}
