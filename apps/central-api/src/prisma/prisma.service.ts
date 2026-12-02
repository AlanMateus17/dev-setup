// Acesso ao Postgres da Central só pelo Prisma (ADR 0031). A URL vem do ambiente e nunca aparece em log nem em resposta.
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../gerado/prisma/client.js";

export const VARIAVEL_DO_BANCO = "CENTRAL_DATABASE_URL";

export function urlDoBanco(ambiente: NodeJS.ProcessEnv = process.env): string {
  const url = ambiente[VARIAVEL_DO_BANCO];
  if (!url) {
    throw new Error(
      `${VARIAVEL_DO_BANCO} não está definida. Rode pelo just central-api, que monta a URL a partir de infra/central/.env.`,
    );
  }
  return url;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    // Sem resposta em 2 s, o banco conta como fora do ar: a saúde não pode ficar pendurada.
    super({ adapter: new PrismaPg({ connectionString: urlDoBanco(), connectionTimeoutMillis: 2000 }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
