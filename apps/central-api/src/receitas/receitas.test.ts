// N4 (ADR 0031): os testes do /rodar, /aprovar, do executor (test_web.py e test_allowlist.py) e do cofre na web
// (test_cofre.py TestCofreNaWeb) reescritos para o NestJS, contra um Postgres de verdade, com um just falso.
import "reflect-metadata";
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type BancoDeTeste, criarBancoDeTeste, limpar, URL_BASE } from "../../teste/banco.js";
import { cliFalso, MESTRE } from "../../teste/cofre.js";
import { AppModule } from "../app.module.js";
import { CofreService } from "../cofre/cofre.service.js";
import { AuditoriaService } from "../seguranca/auditoria.service.js";
import { UsuariosService } from "../seguranca/usuarios.service.js";
import { ExecutorService, LINHAS_MAX } from "./executor.service.js";
import { carregar } from "./allowlist.js";

const SENHA = "senha-longa-123";

describe.skipIf(!URL_BASE)("receitas, aprovações, executor e cofre no Postgres de verdade", () => {
  let b: BancoDeTeste;
  let app: INestApplication;
  let base: string;
  let pasta: string;
  let registro: string;
  let executor: ExecutorService;

  const escreverJust = (corpo: string) => {
    const falso = join(pasta, "just-falso");
    writeFileSync(falso, `#!/bin/sh\n${corpo}\n`);
    chmodSync(falso, 0o755);
    executor.comandoJust = [falso];
  };
  /** Grava os argumentos recebidos (um por linha) e escreve duas linhas, como o just-falso do test_web.py. */
  const justQueRegistra = () => escreverJust(`printf "%s\\n" "$@" >> "${registro}"\necho "linha 1"\necho "linha 2"`);

  beforeAll(async () => {
    b = await criarBancoDeTeste("central_n4");
    process.env.CENTRAL_DATABASE_URL = b.url;
    process.env.AMTECH_CENTRAL_HOSTS = "notebook.tail0.ts.net";
    app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
    executor = app.get(ExecutorService);
    executor.avisar = null;
  });

  afterAll(async () => {
    await app?.close();
    await b?.apagar();
  });

  beforeEach(async () => {
    await limpar(b);
    await b.sql("TRUNCATE central_execucoes, central_aprovacoes");
    pasta = mkdtempSync(join(tmpdir(), "central-n4-"));
    registro = join(pasta, "chamadas.txt");
    process.env.AMTECH_CENTRAL_SEGREDOS = join(pasta, "segredos");
    process.env.FILA_DIR = join(pasta, "fila"); // a receita "pedir" põe na fila: nunca na fila de verdade
    justQueRegistra();
    const u = app.get(UsuariosService);
    await u.salvar("alan", SENHA);
    await u.salvar("visita", SENHA, "leitor");
    const arq = join(pasta, "c.kdbx");
    writeFileSync(arq, "x");
    Object.assign(app.get(CofreService), { caminhoFixo: arq, cliFixo: "/bin/true", rodar: cliFalso(), agora: () => performance.now() / 1000 });
  });

  afterEach(async () => {
    for (let i = 0; i < 100 && executor.emAndamento() > 0; i++) await new Promise((r) => setTimeout(r, 50));
    rmSync(pasta, { recursive: true, force: true });
  });

  async function entrar(usuario = "alan", host = base) {
    const agente = request.agent(host);
    const r = await agente.post("/api/login").set("Origin", base).send({ usuario, senha: SENHA });
    expect(r.status, `login de ${usuario}`).toBe(200);
    const csrf = r.body.csrf as string;
    const post = (url: string, corpo: object = {}) => agente.post(url).set("Origin", base).set("X-CSRF-Token", csrf).send(corpo);
    return { agente, csrf, post };
  }

  async function esperarFim(agente: ReturnType<typeof request.agent>, id: string) {
    for (let i = 0; i < 100; i++) {
      const r = await agente.get(`/api/execucoes/${id}`);
      if (r.body.fim) return r.body;
      await new Promise((ok) => setTimeout(ok, 50));
    }
    throw new Error("a execução não terminou");
  }

  const chamadas = () => (existsSync(registro) ? readFileSync(registro, "utf8") : "");

  // ------------------------------------------------------------------ rodar (test_web.py)
  describe("rodar", () => {
    it("automático roda direto, sem shell: $(id) chega como texto, não como comando", async () => {
      const { agente, post } = await entrar();
      const r = await post("/api/rodar", { receita: "buscar", campos: { texto: "criar página $(id); rm -rf /" } });
      expect(r.status).toBe(201);
      const fim = await esperarFim(agente, r.body.execucao);
      expect(fim.codigo).toBe(0);
      expect(fim.linhas).toContain("linha 1");
      expect(chamadas()).toContain("criar página $(id); rm -rf /\n");
      const linhas = await b.sql("SELECT acao FROM central_auditoria ORDER BY id");
      expect(linhas.rows.map((l) => l.acao)).toEqual(expect.arrayContaining(["receita.inicio", "receita.fim"]));
    });

    it("o pedido para a fila (ação Python) grava o texto como texto, na fila do teste", async () => {
      const { agente, post } = await entrar();
      const r = await post("/api/rodar", { receita: "pedir", campos: { texto: "criar página $(id)" } });
      const fim = await esperarFim(agente, r.body.execucao);
      expect(fim.codigo).toBe(0);
      expect(fim.linhas.join("\n")).toMatch(/Na fila: \d{8}-\d{6} \(dev-setup\)/);
      const item = readFileSync(join(pasta, "fila", readdirSync(join(pasta, "fila")).find((n) => /^\d{8}-\d{6}\.json$/.test(n))!), "utf8");
      expect(JSON.parse(item).pedido).toBe("criar página $(id)");
    });

    it("injeção, proibidas, só-terminal e opção inventada são recusadas, e nada roda", async () => {
      const { post } = await entrar();
      for (const pedido of [
        { receita: "colher", campos: { etapa: '0.1"; touch /tmp/x; "' } },
        { receita: "senha" },
        { receita: "medir", campos: { comando: "id" } },
        { receita: "ligar", opcoes: ["--qualquer"] },
        { receita: "nao-existe" },
      ]) {
        expect((await post("/api/rodar", pedido)).status, JSON.stringify(pedido)).toBe(400);
      }
      expect(chamadas()).toBe("");
      const recusas = await b.sql("SELECT count(*)::int AS n FROM central_auditoria WHERE acao = 'receita.recusada'");
      expect(recusas.rows[0].n).toBe(5);
    });

    it("as proibidas não aparecem na lista; o leitor vê o que pode pedir", async () => {
      const { agente } = await entrar("visita");
      const r = await agente.get("/api/receitas");
      const todas = Object.values(r.body as Record<string, { nome: string; pode_pedir: boolean }[]>).flat();
      for (const nome of ["senhas-rodar", "cofre-abrir", "medir", "central-usuario"]) expect(todas.map((x) => x.nome)).not.toContain(nome);
      expect(todas.find((x) => x.nome === "agora")?.pode_pedir).toBe(true);
      expect(todas.find((x) => x.nome === "backup")?.pode_pedir).toBe(false);
    });

    it("o leitor não pede o que precisa de aprovação nem aprova", async () => {
      const dono = await entrar();
      const pedido = await dono.post("/api/rodar", { receita: "backup" });
      const leitor = await entrar("visita");
      expect((await leitor.post("/api/rodar", { receita: "backup" })).status).toBe(403);
      expect((await leitor.post(`/api/aprovacoes/${pedido.body.aprovacao}`, { acao: "aprovar" })).status).toBe(403);
      const lista = await leitor.agente.get("/api/aprovacoes");
      expect(lista.body).toMatchObject({ pode_aprovar: false, pendentes: [{ receita: "backup" }] });
      // A tela comum (N5) mostra a descrição em português, não o nome técnico.
      expect(lista.body.pendentes[0].descricao).toBe(carregar().receitas.backup.descricao);
    });

    it("CSRF obrigatório: sem ele, nada roda", async () => {
      const { agente } = await entrar();
      const r = await agente.post("/api/rodar").set("Origin", base).send({ receita: "agora" });
      expect(r.status).toBe(403);
      expect(chamadas()).toBe("");
    });
  });

  // ------------------------------------------------------------------ aprovações (test_web.py e TestBanco)
  describe("aprovações", () => {
    it("pede-ok só roda depois de aprovado, e a aprovação é de uso único", async () => {
      const { agente, post } = await entrar();
      const r = await post("/api/rodar", { receita: "backup" });
      expect(r.status).toBe(202);
      expect(chamadas()).toBe("");
      const ok = await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "aprovar" });
      expect(ok.status).toBe(200);
      await esperarFim(agente, ok.body.execucao);
      expect(chamadas()).not.toBe("");
      expect((await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "aprovar" })).status).toBe(409);
      const { rows } = await b.sql("SELECT estado, execucao_id FROM central_aprovacoes");
      expect(rows[0]).toEqual({ estado: "aprovada", execucao_id: ok.body.execucao });
    });

    it("recusar não roda nada", async () => {
      const { post } = await entrar();
      const r = await post("/api/rodar", { receita: "backup" });
      expect((await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "recusar" })).status).toBe(200);
      expect(chamadas()).toBe("");
    });

    it("merge exige a confirmação dupla com o número do PR", async () => {
      const { post } = await entrar();
      const r = await post("/api/rodar", { receita: "aprovar", campos: { n: "41" } });
      expect((await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "aprovar", confirmacao: "42" })).status).toBe(400);
      expect(chamadas()).toBe("");
    });

    it("aprovação vencida não roda", async () => {
      const { post } = await entrar();
      const r = await post("/api/rodar", { receita: "backup" });
      await b.sql("UPDATE central_aprovacoes SET expira = now() - interval '1 hour'");
      expect((await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "aprovar" })).status).toBe(409);
      expect(chamadas()).toBe("");
    });

    it("sem vaga, a aprovação não se perde: nada é gasto e ela continua pendente", async () => {
      const { post } = await entrar();
      const r = await post("/api/rodar", { receita: "backup" });
      executor.maxSimultaneas = 0;
      try {
        expect((await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "aprovar" })).status).toBe(409);
      } finally {
        executor.maxSimultaneas = 4;
      }
      const { rows } = await b.sql("SELECT estado FROM central_aprovacoes");
      expect(rows[0].estado).toBe("pendente");
    });

    it("na hora de aprovar, a allowlist é conferida de novo (pedido adulterado no banco não passa)", async () => {
      const { post } = await entrar();
      const r = await post("/api/rodar", { receita: "aprovar", campos: { n: "41" } });
      await b.sql(`UPDATE central_aprovacoes SET args = '["41; rm -rf /"]'::jsonb`);
      expect((await post(`/api/aprovacoes/${r.body.aprovacao}`, { acao: "aprovar", confirmacao: "41; rm -rf /" })).status).toBe(409);
      expect(chamadas()).toBe("");
    });
  });

  // ------------------------------------------------------------------ executor (TestExecutor* do Python)
  describe("executor", () => {
    const ctx = { nivel: "automatico", organizacao_id: 1, usuario_id: null, origem: "teste", timeout: 30 };
    const esperar = async (id: string) => {
      for (let i = 0; i < 200; i++) {
        const l = executor.ler(id, 0);
        if (l?.[1]) return l;
        await new Promise((ok) => setTimeout(ok, 50));
      }
      throw new Error("não terminou");
    };

    it("o ambiente da receita não leva segredo do motor", async () => {
      process.env.GH_TOKEN = "segredo-que-nao-pode-vazar";
      escreverJust(`env > "${registro}"`);
      try {
        await esperar(await executor.iniciar("agora", [], ctx));
      } finally {
        delete process.env.GH_TOKEN;
      }
      const amb = chamadas();
      expect(amb).toContain("AMTECH_CENTRAL=1");
      expect(amb).not.toContain("segredo-que-nao-pode-vazar");
      expect(amb).not.toContain("CENTRAL_DATABASE_URL");
    });

    it("um filho que escapou e ficou calado não prende a receita", async () => {
      escreverJust("sleep 30 &\necho pronto");
      const inicio = performance.now();
      const [linhas, fim, codigo] = await esperar(await executor.iniciar("agora", [], ctx));
      expect([fim, codigo]).toEqual([true, 0]);
      expect(linhas).toContain("pronto");
      expect(performance.now() - inicio).toBeLessThan(8000);
    });

    it("a receita que terminou fecha mesmo com um filho continuando a escrever", async () => {
      escreverJust("(while true; do echo filho; sleep 0.1; done) &\necho fim-da-receita");
      const inicio = performance.now();
      const [, fim, codigo] = await esperar(await executor.iniciar("agora", [], ctx));
      expect([fim, codigo]).toEqual([true, 0]);
      expect(performance.now() - inicio).toBeLessThan(8000);
    });

    it("saída grande fica limitada na memória e a leitura continua de onde parou", async () => {
      escreverJust(`i=0; while [ $i -lt ${LINHAS_MAX + 500} ]; do echo "linha $i"; i=$((i+1)); done`);
      const id = await executor.iniciar("agora", [], ctx);
      const [linhas, , , desde] = await esperar(id);
      expect(linhas.length).toBeLessThanOrEqual(LINHAS_MAX);
      expect(executor.ler(id, desde)![0]).toEqual([]);
      const { rows } = await b.sql("SELECT length(saida) AS n, saida LIKE '%linhas do começo descartadas%' AS avisa FROM central_execucoes WHERE id = $1", [id]);
      expect(rows[0].avisa).toBe(true);
      expect(rows[0].n).toBeLessThanOrEqual(20_100);
    });

    it("tempo esgotado para o grupo inteiro e registra o código", async () => {
      escreverJust("sleep 30");
      const [linhas, fim, codigo] = await esperar(await executor.iniciar("agora", [], { ...ctx, timeout: 1 }));
      expect(fim).toBe(true);
      expect(codigo).not.toBe(0);
      expect(linhas.join("\n")).toContain("tempo esgotado");
    });

    it("a mesma receita não roda duas vezes ao mesmo tempo, e há um limite de 4", async () => {
      escreverJust("sleep 1");
      await executor.iniciar("agora", [], ctx);
      await expect(executor.iniciar("agora", [], ctx)).rejects.toThrow(/já está rodando/);
      expect(executor.semVaga(["a", "b", "c", "d"])).toMatch(/já há 1/);
    });

    it("a auditoria fica íntegra depois de tudo", async () => {
      const { post } = await entrar();
      await post("/api/rodar", { receita: "agora" });
      for (let i = 0; i < 100 && executor.emAndamento() > 0; i++) await new Promise((r) => setTimeout(r, 50));
      expect(await app.get(AuditoriaService).verificar()).toEqual([true, null]);
    });
  });

  // ------------------------------------------------------------------ cofre na web (test_cofre.py TestCofreNaWeb)
  describe("cofre pela API", () => {
    it("no notebook: senha errada 401, certa abre; a lista não traz senha; o segredo só no pedido, e a auditoria não guarda", async () => {
      const { agente, post } = await entrar();
      expect((await post("/api/cofre/abrir", { mestre: "errada", minutos: 15 })).status).toBe(401);
      expect((await post("/api/cofre/abrir", { mestre: MESTRE, minutos: 15 })).status).toBe(200);
      const lista = await agente.get("/api/cofre/entradas");
      expect(lista.body.entradas).toContain("06 Código e nuvem/github.com");
      expect(JSON.stringify(lista.body)).not.toContain("s3nh@");
      const ver = await agente.get("/api/cofre/entrada").query({ nome: "06 Código e nuvem/github.com" });
      expect(ver.body).toMatchObject({ usuario: "alan", tem_notas: true });
      expect(JSON.stringify(ver.body)).not.toContain("1111");
      const r = await post("/api/cofre/segredo", { nome: "06 Código e nuvem/github.com", campo: "senha" });
      expect(r.body).toEqual({ valor: "s3nh@-github" });
      expect(r.headers["cache-control"]).toBe("no-store");
      expect((await agente.post("/api/cofre/segredo").set("Origin", base).set("X-CSRF-Token", "x".repeat(43)).send({ nome: "06 Código e nuvem/github.com", campo: "senha" })).status).toBe(403);
      const aud = JSON.stringify((await b.sql("SELECT * FROM central_auditoria")).rows);
      expect(aud).toContain("cofre.leitura");
      expect(aud).not.toContain("s3nh@");
      expect(aud).not.toContain(MESTRE);
    });

    it("pelo celular (Host do Tailscale), cada segredo pede a senha mestra de novo", async () => {
      const celular = request.agent(base);
      const host = "notebook.tail0.ts.net";
      const login = await celular.post("/api/login").set("Host", host).send({ usuario: "alan", senha: SENHA });
      const csrf = login.body.csrf;
      const post = (url: string, corpo: object) => celular.post(url).set("Host", host).set("X-CSRF-Token", csrf).send(corpo);
      expect((await post("/api/cofre/abrir", { mestre: MESTRE, minutos: 15 })).status).toBe(200);
      const pedido = { nome: "01 Bancos e dinheiro/Nubank", campo: "senha" };
      expect((await post("/api/cofre/segredo", pedido)).status).toBe(403);
      expect((await post("/api/cofre/segredo", { ...pedido, mestre: "errada" })).status).toBe(403);
      expect((await post("/api/cofre/segredo", { ...pedido, mestre: MESTRE })).body).toEqual({ valor: "s3nh@-nubank" });
    });

    it("o desbloqueio não vaza para outra sessão, e sair tranca", async () => {
      const a = await entrar();
      await a.post("/api/cofre/abrir", { mestre: MESTRE, minutos: 15 });
      const b2 = await entrar();
      expect((await b2.agente.get("/api/cofre")).body.aberto).toBe(false);
      expect((await b2.post("/api/cofre/segredo", { nome: "01 Bancos e dinheiro/Nubank", campo: "senha" })).status).toBe(401);
      await a.post("/api/sair");
      const de_novo = await entrar();
      expect((await de_novo.agente.get("/api/cofre")).body.aberto).toBe(false);
    });

    it("o leitor não abre nem vê o cofre", async () => {
      const { agente, post } = await entrar("visita");
      expect((await agente.get("/api/cofre")).status).toBe(403);
      expect((await agente.get("/api/cofre/o-que-guardar")).status).toBe(403);
      expect((await post("/api/cofre/abrir", { mestre: MESTRE, minutos: 15 })).status).toBe(403);
      expect((await post("/api/cofre/segredo", { nome: "01 Bancos e dinheiro/Nubank", campo: "senha" })).status).toBe(403);
    });
  });
});
