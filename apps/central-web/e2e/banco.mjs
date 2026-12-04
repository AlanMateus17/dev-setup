// Banco descartável para o teste de ponta a ponta da tela (ADR 0031, N5). Nunca toca no banco "central" de verdade.
//   node e2e/banco.mjs criar           → cria, aplica as migrações do Prisma e imprime {"nome","url"}
//   node e2e/banco.mjs pedido URL       → põe um pedido de backup esperando aprovação (o teste só recusa: nada roda)
//   node e2e/banco.mjs apagar NOME
// A URL base vem de CENTRAL_PG_TESTE (CI) ou CENTRAL_DATABASE_URL, como nos testes do motor.
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const BASE = process.env.CENTRAL_PG_TESTE ?? process.env.CENTRAL_DATABASE_URL;
const MIGRACOES = new URL("../../central-db/prisma/migrations/", import.meta.url);

function comBanco(url, banco) {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
}

async function comCliente(url, f) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}

const [acao, alvo] = process.argv.slice(2);
if (!BASE) {
  console.error("sem CENTRAL_PG_TESTE nem CENTRAL_DATABASE_URL");
  process.exit(2);
}
if (acao === "criar") {
  const nome = `central_e2e_${randomBytes(4).toString("hex")}`;
  await comCliente(comBanco(BASE, "postgres"), (c) => c.query(`CREATE DATABASE "${nome}"`));
  const url = comBanco(BASE, nome);
  await comCliente(url, async (c) => {
    for (const m of readdirSync(MIGRACOES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
      await c.query(readFileSync(new URL(`${m}/migration.sql`, MIGRACOES), "utf8"));
    }
  });
  console.log(JSON.stringify({ nome, url }));
} else if (acao === "pedido") {
  await comCliente(alvo, (c) =>
    c.query(
      `INSERT INTO central_aprovacoes (id, organizacao_id, receita, args, origem, criado, expira)
       SELECT 'e2e' || substr(md5(random()::text), 1, 8), id, 'backup', '[]', 'web',
              (now() AT TIME ZONE 'utc')::timestamp(0), (now() AT TIME ZONE 'utc')::timestamp(0) + interval '30 minutes'
       FROM central_organizacoes LIMIT 1`,
    ),
  );
} else if (acao === "apagar" && /^central_e2e_[0-9a-f]{8}$/.test(alvo ?? "")) {
  await comCliente(comBanco(BASE, "postgres"), (c) => c.query(`DROP DATABASE IF EXISTS "${alvo}" WITH (FORCE)`));
} else {
  console.error("use: criar | pedido URL | apagar NOME");
  process.exit(2);
}
