// Prisma 7 no motor da Central (ADR 0031, N2). O esquema e as migrações são de apps/central-db: aqui só se gera o cliente.
// A URL vem só do ambiente (CENTRAL_DATABASE_URL); nunca escreva a senha aqui nem num .env desta pasta.
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "../central-db/prisma/schema.prisma",
});
