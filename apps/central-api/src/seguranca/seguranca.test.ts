// N3 (ADR 0031): os testes de segurança do FastAPI (test_allowlist.py TestBanco e test_web.py) reescritos para o NestJS,
// contra um Postgres de verdade (um banco descartável criado por teste/banco.ts). Rodam no CI e no just central-api testar.
import "reflect-metadata";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type BancoDeTeste, criarBancoDeTeste, limpar, URL_BASE } from "../../teste/banco.js";
import { AppModule } from "../app.module.js";
import { AuditoriaService } from "./auditoria.service.js";
import { CAMPOS_AUDITORIA, type CamposAuditoria, hashAuditoria, INICIO_CORRENTE } from "./cripto.js";
import { ARQ_ANCORA, ARQ_CHAVE } from "./segredos.js";
import { SESSAO_MAXIMA_MS, SESSAO_OCIOSA_MS, SessoesService } from "./sessoes.service.js";
import { BLOQUEIO_MS, UsuariosService } from "./usuarios.service.js";

const SENHA = "senha-longa-123";

describe.skipIf(!URL_BASE)("segurança no Postgres de verdade", () => {
  let b: BancoDeTeste;
  let app: INestApplication;
  let base: string;
  let usuarios: UsuariosService;
  let sessoes: SessoesService;
  let auditoria: AuditoriaService;
  let segredos: string;

  beforeAll(async () => {
    b = await criarBancoDeTeste("central_n3");
    process.env.CENTRAL_DATABASE_URL = b.url;
    process.env.AMTECH_CENTRAL_SEGREDOS = mkdtempSync(join(tmpdir(), "central-segredos-"));
    app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    const { port } = app.getHttpServer().address() as { port: number };
    base = `http://127.0.0.1:${port}`;
    usuarios = app.get(UsuariosService);
    sessoes = app.get(SessoesService);
    auditoria = app.get(AuditoriaService);
  });

  afterAll(async () => {
    await app?.close();
    await b?.apagar();
  });

  beforeEach(async () => {
    await limpar(b);
    rmSync(process.env.AMTECH_CENTRAL_SEGREDOS!, { recursive: true, force: true });
    segredos = mkdtempSync(join(tmpdir(), "central-segredos-"));
    process.env.AMTECH_CENTRAL_SEGREDOS = segredos;
  });

  const linhas = async () => (await b.sql("SELECT * FROM central_auditoria ORDER BY id")).rows;
  const campos = (l: Record<string, unknown>) => Object.fromEntries(CAMPOS_AUDITORIA.map((c) => [c, l[c]])) as CamposAuditoria;

  // ------------------------------------------------------------------ usuários e sessões (TestBanco do Python)
  describe("usuários e sessões", () => {
    it("senha curta é recusada; a certa entra; a errada e o usuário inexistente não", async () => {
      await expect(usuarios.salvar("alan", "curta")).rejects.toThrow(/12 caracteres/);
      await usuarios.salvar("alan", SENHA);
      expect(await usuarios.autenticar("alan", SENHA)).not.toBeNull();
      expect(await usuarios.autenticar("alan", "errada-errada")).toBeNull();
      expect(await usuarios.autenticar("ninguem", SENHA)).toBeNull();
    });

    it("5 erros bloqueiam por 15 minutos, até com a senha certa", async () => {
      await usuarios.salvar("alan", SENHA);
      for (let i = 0; i < 5; i++) await usuarios.autenticar("alan", "errada-errada");
      expect(await usuarios.autenticar("alan", SENHA), "deveria estar bloqueado").toBeNull();
      expect(await usuarios.autenticar("alan", SENHA, new Date(Date.now() + BLOQUEIO_MS + 1000))).not.toBeNull();
    });

    it("a sessão expira ociosa (12 h) e pelo tempo máximo (7 dias)", async () => {
      const id = await usuarios.salvar("alan", SENHA);
      const { token } = await sessoes.criar({ id, organizacao_id: await usuarios.orgPadrao() });
      expect(await sessoes.ler(token)).not.toBeNull();
      expect(await sessoes.ler(token, new Date(Date.now() + SESSAO_OCIOSA_MS + 60_000))).toBeNull();
      const outra = await sessoes.criar({ id, organizacao_id: await usuarios.orgPadrao() }, "", new Date(Date.now() - SESSAO_MAXIMA_MS - 60_000));
      await b.sql("UPDATE central_sessoes SET ultimo_uso = now() WHERE token_hash = $1", [createHash("sha256").update(outra.token).digest("hex")]);
      expect(await sessoes.ler(outra.token)).toBeNull();
    });

    it("trocar a senha derruba todas as sessões", async () => {
      const id = await usuarios.salvar("alan", SENHA);
      const { token } = await sessoes.criar({ id, organizacao_id: await usuarios.orgPadrao() });
      await usuarios.salvar("alan", "outra-senha-456");
      expect(await sessoes.ler(token)).toBeNull();
    });

    it("o banco guarda o SHA-256 do token, nunca o token", async () => {
      const id = await usuarios.salvar("alan", SENHA);
      const { token } = await sessoes.criar({ id, organizacao_id: await usuarios.orgPadrao() });
      const { rows } = await b.sql("SELECT token_hash FROM central_sessoes");
      expect(rows[0].token_hash).toBe(createHash("sha256").update(token).digest("hex"));
      expect(JSON.stringify(rows)).not.toContain(token);
    });
  });

  // ------------------------------------------------------------------ auditoria (TestBanco do Python)
  describe("auditoria encadeada", () => {
    it("detecta uma linha alterada, na linha certa", async () => {
      for (let i = 0; i < 3; i++) await auditoria.auditar(`acao${i}`);
      expect(await auditoria.verificar()).toEqual([true, null]);
      await b.sql("UPDATE central_auditoria SET resultado = 'mexido' WHERE id = 2");
      expect(await auditoria.verificar()).toEqual([false, 2]);
    });

    it("detecta uma linha apagada no meio", async () => {
      for (let i = 0; i < 3; i++) await auditoria.auditar(`acao${i}`);
      await b.sql("DELETE FROM central_auditoria WHERE id = 2");
      expect(await auditoria.verificar()).toEqual([false, 3]);
    });

    it("a corrente recalculada sem a chave (SHA-256 puro) é acusada", async () => {
      for (let i = 0; i < 3; i++) await auditoria.auditar(`acao${i}`);
      let anterior = INICIO_CORRENTE;
      for (const l of await linhas()) {
        const c = campos(l);
        if (l.id === 2) c.resultado = "mexido";
        const h = hashAuditoria(anterior, c, 1);
        await b.sql("UPDATE central_auditoria SET resultado = $1, hash_anterior = $2, hash = $3 WHERE id = $4", [c.resultado, anterior, h, l.id]);
        anterior = h;
      }
      expect((await auditoria.verificar())[0]).toBe(false);
    });

    it("linhas apagadas no fim: a âncora acusa, e o resumo também", async () => {
      for (let i = 0; i < 4; i++) await auditoria.auditar(`acao${i}`);
      await b.sql("DELETE FROM central_auditoria WHERE id >= 3");
      expect((await auditoria.verificar())[0]).toBe(false);
      expect(await auditoria.resumo()).toBe(false);
    });

    it("linhas antigas (v1) antes da chave continuam valendo; rebaixar uma linha nova para v1 é acusado", async () => {
      let anterior = INICIO_CORRENTE;
      for (let i = 0; i < 2; i++) {
        const c: CamposAuditoria = { quando: `2026-11-27T0${i}:00:00`, organizacao_id: null, usuario_id: null, origem: "web", acao: `v1-${i}`, alvo: "", nivel: "", resultado: "" };
        const h = hashAuditoria(anterior, c, 1);
        await b.sql(
          "INSERT INTO central_auditoria (quando, organizacao_id, usuario_id, origem, acao, alvo, nivel, resultado, hash_anterior, hash, assinatura) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1)",
          [c.quando, c.organizacao_id, c.usuario_id, c.origem, c.acao, c.alvo, c.nivel, c.resultado, anterior, h],
        );
        anterior = h;
      }
      await auditoria.auditar("v2");
      expect(await auditoria.verificar()).toEqual([true, null]);
      await b.sql("UPDATE central_auditoria SET assinatura = 1 WHERE acao = 'v2'");
      expect((await auditoria.verificar())[0]).toBe(false);
    });

    it("âncora apagada é acusada", async () => {
      for (let i = 0; i < 3; i++) await auditoria.auditar(`acao${i}`);
      unlinkSync(join(segredos, ARQ_ANCORA));
      await b.sql("DELETE FROM central_auditoria WHERE id = 3");
      expect((await auditoria.verificar())[0]).toBe(false);
      expect(await auditoria.resumo()).toBe(false);
    });

    it("rebaixar tudo para v1 com uma âncora falsa é acusado", async () => {
      for (let i = 0; i < 3; i++) await auditoria.auditar(`acao${i}`);
      let anterior = INICIO_CORRENTE;
      for (const l of await linhas()) {
        const h = hashAuditoria(anterior, campos(l), 1);
        await b.sql("UPDATE central_auditoria SET assinatura = 1, hash_anterior = $1, hash = $2 WHERE id = $3", [anterior, h, l.id]);
        anterior = h;
      }
      writeFileSync(join(segredos, ARQ_ANCORA), `3 ${anterior} 999 ${"0".repeat(64)}\n`);
      expect((await auditoria.verificar())[0]).toBe(false);
    });

    it("apagar a chave e a âncora juntas é acusado", async () => {
      for (let i = 0; i < 3; i++) await auditoria.auditar(`acao${i}`);
      unlinkSync(join(segredos, ARQ_CHAVE));
      unlinkSync(join(segredos, ARQ_ANCORA));
      expect((await auditoria.verificar())[0]).toBe(false);
      expect(await auditoria.resumo()).toBe(false);
    });

    it("primeiro uso com várias gravações ao mesmo tempo cria uma chave só e a corrente fica íntegra", async () => {
      await Promise.all(Array.from({ length: 10 }, (_, t) => (async () => { for (let i = 0; i < 5; i++) await auditoria.auditar(`t${t}-${i}`); })()));
      expect(await auditoria.verificar()).toEqual([true, null]);
      expect((await linhas()).length).toBe(50);
    });

    it("200 gravações concorrentes sem erro e com a corrente íntegra", async () => {
      await Promise.all(Array.from({ length: 8 }, (_, t) => (async () => { for (let i = 0; i < 25; i++) await auditoria.auditar(`t${t}-${i}`); })()));
      expect(await auditoria.verificar()).toEqual([true, null]);
      expect((await linhas()).length).toBe(200);
    });

    it("a chave fica fora do banco, com permissão 600", async () => {
      await auditoria.auditar("x");
      expect(statSync(join(segredos, ARQ_CHAVE)).mode & 0o777).toBe(0o600);
      expect(statSync(join(segredos, ARQ_ANCORA)).mode & 0o777).toBe(0o600);
    });

    it("a corrente que o Python assinou, copiada para o Postgres, confere e continua", async () => {
      const f = JSON.parse(readFileSync(new URL("./fixtures/corrente-python.json", import.meta.url), "utf8"));
      writeFileSync(join(segredos, ARQ_CHAVE), f.chave_hex, { mode: 0o600 });
      writeFileSync(join(segredos, ARQ_ANCORA), f.ancora + "\n", { mode: 0o600 });
      for (const l of f.linhas) {
        await b.sql(
          "INSERT INTO central_auditoria (id, quando, organizacao_id, usuario_id, origem, acao, alvo, nivel, resultado, hash_anterior, hash, assinatura) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
          [l.id, l.quando, l.organizacao_id, l.usuario_id, l.origem, l.acao, l.alvo, l.nivel, l.resultado, l.hash_anterior, l.hash, l.assinatura],
        );
      }
      await b.sql("SELECT setval(pg_get_serial_sequence('central_auditoria', 'id'), (SELECT max(id) FROM central_auditoria))");
      await b.sql("INSERT INTO central_config VALUES ('auditoria_assinada_desde', $1)", [f.ancora.split(" ")[2]]);
      expect(await auditoria.verificar()).toEqual([true, null]);
      await auditoria.auditar("depois-da-copia", { alvo: "🔐 ação" });
      expect(await auditoria.verificar()).toEqual([true, null]);
      expect(existsSync(join(segredos, ARQ_ANCORA))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ HTTP (test_web.py)
  describe("pela API", () => {
    async function entrar(usuario = "alan", senha = SENHA) {
      const agente = request.agent(base);
      const r = await agente.post("/api/login").set("Origin", base).send({ usuario, senha });
      return { agente, r, csrf: r.body.csrf as string };
    }

    beforeEach(async () => {
      await usuarios.salvar("alan", SENHA);
      await usuarios.salvar("visita", SENHA, "leitor");
    });

    it("sem login não entra; a saúde e o OpenAPI continuam abertos", async () => {
      expect((await request(base).get("/api/sessao")).status).toBe(401);
      expect((await request(base).get("/api/auditoria")).status).toBe(401);
      expect((await request(base).get("/api/saude")).status).toBe(200);
      expect((await request(base).get("/api/openapi.json")).status).toBe(200);
    });

    it("Host de fora é recusado; Origin de outro site, de outra porta ou null também", async () => {
      expect((await request(base).get("/api/saude").set("Host", "evil.com")).status).toBe(400);
      const { agente, csrf } = await entrar();
      for (const origem of ["http://evil.com", "http://127.0.0.1:3000", "null", "http://127.0.0.1"]) {
        const r = await agente.post("/api/sair").set("Origin", origem).set("X-CSRF-Token", csrf).send({});
        expect(r.status, origem).toBe(403);
      }
      expect((await agente.get("/api/sessao")).status, "a sessão continua depois das tentativas").toBe(200);
    });

    it("POST que não é JSON é recusado (formulário de outro site não passa)", async () => {
      const r = await request(base).post("/api/login").type("form").send({ usuario: "alan", senha: SENHA });
      expect(r.status).toBe(415);
    });

    it("login errado: 401, mensagem em português e falha na auditoria", async () => {
      const { r } = await entrar("alan", "errada-errada");
      expect(r.status).toBe(401);
      expect(r.body.erro).toMatch(/incorretos/);
      expect((await linhas()).map((l) => l.acao)).toEqual(["login.falha"]);
    });

    it("login certo: cookie HttpOnly e SameSite=Strict, sem o token no corpo", async () => {
      const { r } = await entrar();
      expect(r.status).toBe(200);
      const cookie = ([] as string[]).concat(r.headers["set-cookie"] ?? []).find((c) => c.startsWith("central_sessao="))!;
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Strict/);
      expect(cookie).toMatch(/Path=\//);
      const token = cookie.split(";")[0].split("=")[1];
      expect(JSON.stringify(r.body)).not.toContain(token);
      expect(r.body).toMatchObject({ usuario: "alan", papel: "dono", pode_aprovar: true });
    });

    it("CSRF obrigatório em POST: sem ele ou errado, 403; certo, sai e a sessão acaba", async () => {
      const { agente, csrf } = await entrar();
      expect((await agente.post("/api/sair").set("Origin", base).send({})).status).toBe(403);
      expect((await agente.post("/api/sair").set("Origin", base).set("X-CSRF-Token", "x".repeat(43)).send({})).status).toBe(403);
      expect((await agente.post("/api/sair").set("Origin", base).set("X-CSRF-Token", csrf).send({})).status).toBe(200);
      expect((await agente.get("/api/sessao")).status).toBe(401);
    });

    it("papéis: o leitor não vê a auditoria; o dono vê, e a corrente está íntegra depois do uso", async () => {
      const leitor = await entrar("visita");
      expect(leitor.r.body).toMatchObject({ papel: "leitor", pode_aprovar: false });
      expect((await leitor.agente.get("/api/auditoria")).status).toBe(403);
      const dono = await entrar();
      const r = await dono.agente.get("/api/auditoria");
      expect(r.status).toBe(200);
      expect(r.body.integra).toBe(true);
      expect(r.body.linhas.map((l: { acao: string }) => l.acao)).toEqual(["login.ok", "login.ok"]);
    });

    it("cabeçalhos de segurança em toda resposta", async () => {
      const r = await request(base).get("/api/saude");
      expect(r.headers["content-security-policy"]).toContain("default-src 'none'");
      expect(r.headers["x-frame-options"]).toBe("DENY");
      expect(r.headers["x-content-type-options"]).toBe("nosniff");
      expect(r.headers["cache-control"]).toBe("no-store");
      expect(r.headers["x-powered-by"]).toBeUndefined();
    });
  });
});
