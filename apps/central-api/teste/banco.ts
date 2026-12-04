// Ajuda dos testes de ponta a ponta (fora de src/: o motor fala com o banco só pelo Prisma; aqui é só preparar o terreno).
// Cria um banco descartável no mesmo Postgres, aplica a migração do Prisma e apaga no fim.
// Nunca usa o banco "central" de verdade: no notebook, a corrente de auditoria e a âncora reais ficam intactas.
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

// Todas as migrações do Prisma, na ordem do nome (0001, 0002...), como o prisma migrate deploy aplica.
const MIGRACOES = new URL("../../central-db/prisma/migrations/", import.meta.url);

/** URL base para os testes de ponta a ponta: CENTRAL_PG_TESTE (CI) ou CENTRAL_DATABASE_URL (just central-api testar). */
export const URL_BASE = process.env.CENTRAL_PG_TESTE ?? process.env.CENTRAL_DATABASE_URL;

function comBanco(url: string, banco: string): string {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
}

export type BancoDeTeste = { url: string; sql: (texto: string, valores?: unknown[]) => Promise<pg.QueryResult>; apagar: () => Promise<void> };

export async function criarBancoDeTeste(prefixo: string): Promise<BancoDeTeste> {
  if (!URL_BASE) throw new Error("sem CENTRAL_PG_TESTE nem CENTRAL_DATABASE_URL");
  const nome = `${prefixo}_${randomBytes(4).toString("hex")}`;
  const admin = new pg.Client({ connectionString: comBanco(URL_BASE, "postgres") });
  await admin.connect();
  await admin.query(`CREATE DATABASE "${nome}"`);
  await admin.end();

  const url = comBanco(URL_BASE, nome);
  const cliente = new pg.Client({ connectionString: url });
  await cliente.connect();
  for (const m of readdirSync(MIGRACOES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    await cliente.query(readFileSync(new URL(`${m}/migration.sql`, MIGRACOES), "utf8"));
  }
  return {
    url,
    sql: (texto, valores) => cliente.query(texto, valores),
    apagar: async () => {
      await cliente.end();
      const a = new pg.Client({ connectionString: comBanco(URL_BASE!, "postgres") });
      await a.connect();
      await a.query(`DROP DATABASE IF EXISTS "${nome}" WITH (FORCE)`);
      await a.end();
    },
  };
}

/** Limpa o que os testes gravam, mantendo os papéis e a organização da migração. */
export async function limpar(b: BancoDeTeste): Promise<void> {
  await b.sql("TRUNCATE central_auditoria, central_sessoes, central_preferencias, central_conforto, central_config RESTART IDENTITY CASCADE");
  await b.sql("DELETE FROM central_usuarios");
}
