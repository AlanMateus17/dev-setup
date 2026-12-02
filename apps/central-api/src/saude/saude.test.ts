// N2 (ADR 0031): /api/saude responde, segue o contrato em Zod e não vaza detalhe do banco.
import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { documentoOpenApi } from "../openapi/openapi.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { SaudeSchema } from "./saude.schema.js";

let app: INestApplication | undefined;

async function subir(prisma?: unknown): Promise<INestApplication> {
  let b = Test.createTestingModule({ imports: [AppModule] });
  if (prisma) b = b.overrideProvider(PrismaService).useValue(prisma);
  app = (await b.compile()).createNestApplication();
  await app.init();
  return app;
}

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("GET /api/saude", () => {
  it("200 com o banco respondendo", async () => {
    const a = await subir({ $queryRaw: async () => [{ "?column?": 1 }] });
    const r = await request(a.getHttpServer()).get("/api/saude");
    expect(r.status).toBe(200);
    expect(SaudeSchema.parse(r.body)).toMatchObject({ status: "ok", banco: { ok: true } });
  });

  it("503 sem banco, sem host nem senha na resposta", async () => {
    const a = await subir({
      $queryRaw: async () => {
        throw new Error("connect ECONNREFUSED amtech:segredo@127.0.0.1:5434");
      },
    });
    const r = await request(a.getHttpServer()).get("/api/saude");
    expect(r.status).toBe(503);
    expect(SaudeSchema.parse(r.body).status).toBe("sem-banco");
    expect(r.text).not.toMatch(/segredo|ECONNREFUSED|5434/);
  });

  it("503 em até 3 s com o Prisma real apontando para uma porta fechada", async () => {
    const antes = process.env.CENTRAL_DATABASE_URL;
    process.env.CENTRAL_DATABASE_URL = "postgresql://ninguem:x@127.0.0.1:1/central";
    try {
      const a = await subir();
      const t = Date.now();
      const r = await request(a.getHttpServer()).get("/api/saude");
      expect(r.status).toBe(503);
      expect(Date.now() - t).toBeLessThan(3000);
      expect(r.text).not.toContain("ninguem");
    } finally {
      if (antes === undefined) delete process.env.CENTRAL_DATABASE_URL;
      else process.env.CENTRAL_DATABASE_URL = antes;
    }
  });

  it("sem CENTRAL_DATABASE_URL o motor nem sobe, com mensagem dizendo o que fazer", async () => {
    const antes = process.env.CENTRAL_DATABASE_URL;
    delete process.env.CENTRAL_DATABASE_URL;
    try {
      await expect(subir()).rejects.toThrow(/CENTRAL_DATABASE_URL não está definida.*just central-api/);
    } finally {
      if (antes !== undefined) process.env.CENTRAL_DATABASE_URL = antes;
    }
  });
});

describe("OpenAPI gerado do Zod", () => {
  it("/api/openapi.json traz a rota da saúde e o esquema igual ao contrato", async () => {
    const a = await subir({ $queryRaw: async () => [] });
    const r = await request(a.getHttpServer()).get("/api/openapi.json");
    expect(r.status).toBe(200);
    expect(r.body.openapi).toBe("3.1.0");
    expect(r.body.paths["/api/saude"].get.responses).toHaveProperty("503");
    const s = documentoOpenApi().components.schemas.Saude as { properties: Record<string, unknown>; required: string[] };
    expect(Object.keys(s.properties).sort()).toEqual(["banco", "mensagem", "status"]);
    expect(s.required).toContain("status");
    expect(r.body.components.schemas.Saude).toEqual(s);
  });
});

// Ponta a ponta com o Postgres de verdade: no CI (CENTRAL_PG_TESTE) e no notebook pelo just central-api testar.
const urlReal = process.env.CENTRAL_DATABASE_URL ?? process.env.CENTRAL_PG_TESTE;
describe.skipIf(!urlReal)("Postgres de verdade", () => {
  it("200 com o Prisma consultando o banco", async () => {
    const antes = process.env.CENTRAL_DATABASE_URL;
    process.env.CENTRAL_DATABASE_URL = urlReal;
    try {
      const a = await subir();
      const r = await request(a.getHttpServer()).get("/api/saude");
      expect(r.status).toBe(200);
      expect(r.body.banco.ok).toBe(true);
    } finally {
      if (antes === undefined) delete process.env.CENTRAL_DATABASE_URL;
      else process.env.CENTRAL_DATABASE_URL = antes;
    }
  });
});
