// N5 (ADR 0031, itens 1 e 2): perfis e conforto por pessoa, contra um Postgres de verdade (banco descartável de teste/banco.ts).
import "reflect-metadata";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type BancoDeTeste, criarBancoDeTeste, limpar, URL_BASE } from "../../teste/banco.js";
import { AppModule } from "../app.module.js";
import { documentoOpenApi } from "../openapi/openapi.js";
import { UsuariosService } from "../seguranca/usuarios.service.js";
import { EuSchema } from "./eu.schema.js";

const SENHA = "senha-longa-123";

describe.skipIf(!URL_BASE)("perfis e conforto no Postgres de verdade", () => {
  let b: BancoDeTeste;
  let app: INestApplication;
  let base: string;
  let usuarios: UsuariosService;

  beforeAll(async () => {
    b = await criarBancoDeTeste("central_n5");
    process.env.CENTRAL_DATABASE_URL = b.url;
    process.env.AMTECH_CENTRAL_SEGREDOS = mkdtempSync(join(tmpdir(), "central-segredos-"));
    app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    const { port } = app.getHttpServer().address() as { port: number };
    base = `http://127.0.0.1:${port}`;
    usuarios = app.get(UsuariosService);
  });

  afterAll(async () => {
    await app?.close();
    await b?.apagar();
  });

  beforeEach(async () => {
    await limpar(b);
    await usuarios.salvar("alan", SENHA);
    await usuarios.salvar("maria", SENHA, "leitor");
  });

  async function entrar(usuario = "alan") {
    const agente = request.agent(base);
    const r = await agente.post("/api/login").set("Origin", base).send({ usuario, senha: SENHA });
    expect(r.status, `login de ${usuario}`).toBe(200);
    const csrf = r.body.csrf as string;
    const put = (corpo: object, comCsrf = true) => {
      const p = agente.put("/api/eu").set("Origin", base);
      return (comCsrf ? p.set("X-CSRF-Token", csrf) : p).send(corpo);
    };
    return { agente, put };
  }

  it("sem sessão: 401", async () => {
    expect((await request(base).get("/api/eu")).status).toBe(401);
  });

  it("quem nunca mexeu vê o padrão: sem perfis, Modo simples ligado, Boas-vindas por fazer", async () => {
    const { agente } = await entrar();
    const r = await agente.get("/api/eu");
    expect(r.status).toBe(200);
    expect(EuSchema.parse(r.body)).toEqual({
      usuario: "alan",
      papel: "dono",
      pode_aprovar: true,
      perfis: [],
      modo_simples: true,
      texto_maior: false,
      alto_contraste: false,
      boas_vindas_feitas: false,
    });
  });

  it("grava perfis e conforto, devolve na ordem da tela e audita só os nomes dos campos", async () => {
    const { agente, put } = await entrar();
    const r = await put({ perfis: ["vida", "estudar"], texto_maior: true, boas_vindas_feitas: true });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ perfis: ["estudar", "vida"], texto_maior: true, alto_contraste: false, boas_vindas_feitas: true });
    expect((await agente.get("/api/eu")).body.perfis).toEqual(["estudar", "vida"]);
    const aud = (await b.sql("SELECT alvo FROM central_auditoria WHERE acao = 'eu.mudou'")).rows;
    expect(aud).toEqual([{ alvo: "boas_vindas_feitas,perfis,texto_maior" }]);
  });

  it("mudar só um campo não apaga os outros", async () => {
    const { put } = await entrar();
    await put({ perfis: ["ensinar"], alto_contraste: true });
    const r = await put({ texto_maior: true });
    expect(r.body).toMatchObject({ perfis: ["ensinar"], alto_contraste: true, texto_maior: true, modo_simples: true });
  });

  it("sem o código CSRF: 403, e nada muda", async () => {
    const { agente, put } = await entrar();
    expect((await put({ texto_maior: true }, false)).status).toBe(403);
    expect((await agente.get("/api/eu")).body.texto_maior).toBe(false);
  });

  it.each([
    ["nenhuma área", { perfis: [] }],
    ["área desconhecida", { perfis: ["jogar"] }],
    ["área repetida", { perfis: ["estudar", "estudar"] }],
    ["campo a mais", { texto_maior: true, papel: "dono" }],
    ["corpo vazio", {}],
    ["desfazer as Boas-vindas", { boas_vindas_feitas: false }],
  ])("recusa %s com 400", async (_nome, corpo) => {
    const { put } = await entrar();
    const r = await put(corpo);
    expect(r.status).toBe(400);
    expect(r.body.erro).toMatch(/área|campos/);
  });

  it("as Boas-vindas guardam a primeira data", async () => {
    const { put } = await entrar();
    await put({ perfis: ["estudar"], boas_vindas_feitas: true });
    const primeira = (await b.sql("SELECT boas_vindas FROM central_conforto")).rows[0].boas_vindas;
    await new Promise((ok) => setTimeout(ok, 1100));
    await put({ boas_vindas_feitas: true });
    expect((await b.sql("SELECT boas_vindas FROM central_conforto")).rows[0].boas_vindas).toEqual(primeira);
  });

  it("cada pessoa tem o seu: o que a Maria muda não muda para o Alan", async () => {
    const maria = await entrar("maria");
    const r = await maria.put({ perfis: ["vida"], alto_contraste: true });
    expect(r.body).toMatchObject({ usuario: "maria", papel: "leitor", pode_aprovar: false, perfis: ["vida"] });
    const alan = await entrar();
    expect((await alan.agente.get("/api/eu")).body).toMatchObject({ perfis: [], alto_contraste: false });
  });

  it("a migração recusa perfil fora da lista, mesmo por fora da API", async () => {
    const id = (await b.sql("SELECT id FROM central_usuarios WHERE nome = 'alan'")).rows[0].id;
    await expect(
      b.sql("INSERT INTO central_conforto (usuario_id, perfis, atualizado) VALUES ($1, ARRAY['jogar'], LOCALTIMESTAMP(0))", [id]),
    ).rejects.toThrow(/central_conforto_perfis_check/);
  });
});

describe("contrato de /api/eu no OpenAPI", () => {
  it("GET e PUT descritos, com os esquemas Eu e MudarEu", () => {
    const doc = documentoOpenApi();
    expect(Object.keys(doc.paths["/api/eu"] ?? {})).toEqual(["get", "put"]);
    expect(doc.components.schemas).toHaveProperty("Eu");
    expect(doc.components.schemas).toHaveProperty("MudarEu");
  });
});
