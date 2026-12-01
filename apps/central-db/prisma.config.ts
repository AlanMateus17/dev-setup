// Configuração do Prisma 7 para o banco da Central (ADR 0030).
// A URL vem só do ambiente: o `just central-db` monta a partir de infra/central/.env, sem mostrar a senha.
// Nunca escreva a senha aqui nem num .env desta pasta.
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("CENTRAL_DATABASE_URL"),
  },
});
