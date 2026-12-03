// N4 (ADR 0031): os testes do cofre do Python (test_cofre.py TestCofre) no NestJS, com um keepassxc-cli falso.
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cofreDeTeste, MESTRE } from "../../teste/cofre.js";
import { CofreService, CofreTrancado, EntradaInexistente, ErroCofre, inventario, noCofre, rodarCli } from "./cofre.service.js";

describe("cofre (unidade, keepassxc-cli falso)", () => {
  let pasta: string;
  let cf: CofreService;
  let relogio: { t: number };
  let chamadas: string[][];

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), "cofre-"));
    chamadas = [];
    ({ cf, relogio } = cofreDeTeste(pasta, chamadas));
  });
  afterEach(() => rmSync(pasta, { recursive: true, force: true }));

  it("abre, lê e tranca por sessão; o desbloqueio vale só para a sessão que digitou a senha", async () => {
    expect(cf.aberto("tok")).toBe(false);
    await expect(cf.entradas("tok")).rejects.toThrow(CofreTrancado);
    await cf.abrir("tok", MESTRE, 15);
    expect(cf.aberto("tok")).toBe(true);
    expect(cf.aberto("outra-sessao")).toBe(false);
    expect(await cf.entradas("tok", "nubank")).toEqual(["01 Bancos e dinheiro/Nubank"]);
    expect(await cf.entradas("tok", "codigo")).toEqual(["06 Código e nuvem/github.com"]); // busca sem acento
    expect(await cf.segredo("tok", "06 Código e nuvem/github.com", "senha")).toBe("s3nh@-github");
    const d = await cf.detalhe("tok", "06 Código e nuvem/github.com");
    expect([d.usuario, d.url, d.tem_totp, d.tem_notas]).toEqual(["alan", "https://github.com", false, true]);
    expect(d).not.toHaveProperty("notas"); // as notas guardam códigos de recuperação: só vêm no clique
    expect(await cf.segredo("tok", "06 Código e nuvem/github.com", "notas")).toBe("códigos de recuperação: 1111");
    cf.trancar("tok");
    expect(cf.aberto("tok")).toBe(false);
  });

  it("só lê entrada que existe; nome com '-' nunca vira opção do keepassxc-cli", async () => {
    await cf.abrir("tok", MESTRE, 5);
    for (const nome of ["nao/existe", "--help", "-a"]) await expect(cf.segredo("tok", nome, "senha")).rejects.toThrow(EntradaInexistente);
    await expect(cf.segredo("tok", "01 Bancos e dinheiro/Nubank", "Password")).rejects.toThrow(EntradaInexistente);
    expect(chamadas.every((c) => c.at(-1) !== "--help")).toBe(true);
  });

  it("o prazo vence, e só 5, 15, 30 ou 60 minutos valem", async () => {
    await cf.abrir("tok", MESTRE, 5);
    relogio.t += 5 * 60 + 1;
    expect(cf.aberto("tok")).toBe(false);
    await expect(cf.abrir("tok", MESTRE, 7)).rejects.toThrow(ErroCofre);
  });

  it("cinco senhas mestras erradas bloqueiam por 15 minutos", async () => {
    for (let i = 0; i < 5; i++) await expect(cf.abrir("tok", "errada", 15)).rejects.toThrow(ErroCofre);
    await expect(cf.abrir("tok", MESTRE, 15)).rejects.toThrow(/tentativas/);
    relogio.t += 15 * 60 + 1;
    await cf.abrir("tok", MESTRE, 15);
    expect(cf.aberto("tok")).toBe(true);
  });

  it("pelo celular confere a senha mestra de novo; 5 erros trancam o cofre", async () => {
    await cf.abrir("tok", MESTRE, 15);
    expect(cf.confirmar("tok", MESTRE)).toBe(true);
    for (let i = 0; i < 5; i++) expect(cf.confirmar("tok", "errada")).toBe(false);
    expect(cf.aberto("tok")).toBe(false);
  });

  it("a senha mestra vai pela entrada padrão, nunca na linha de comando", async () => {
    // com um processo de verdade: o script grava os argumentos e a entrada que recebeu
    const script = join(pasta, "kp-falso.sh");
    writeFileSync(script, `#!/bin/sh\nprintf '%s\\n' "$@" > "${pasta}/args.txt"\ncat > "${pasta}/entrada.txt"\nprintf '01 Bancos e dinheiro/Nubank\\n'\n`);
    chmodSync(script, 0o755);
    const r = await rodarCli(script, ["ls", "-q", "-R", "-f", "c.kdbx"], `${MESTRE}\n`);
    expect(r).toEqual({ codigo: 0, saida: "01 Bancos e dinheiro/Nubank\n" });
    expect(readFileSync(join(pasta, "args.txt"), "utf8")).not.toContain(MESTRE);
    expect(readFileSync(join(pasta, "entrada.txt"), "utf8")).toBe(`${MESTRE}\n`);
    await cf.abrir("tok", MESTRE, 15);
    await cf.segredo("tok", "01 Bancos e dinheiro/Nubank", "senha");
    expect(chamadas.every((c) => !c.join(" ").includes(MESTRE))).toBe(true);
  });

  it("o que guardar: o inventário do Python, com onde cada item está no cofre (trancado, não dá para saber)", async () => {
    const trancado = await cf.oQueGuardar("tok");
    expect(trancado.length).toBeGreaterThan(5);
    expect(trancado.every((i) => i.no_cofre === null)).toBe(true);
    await cf.abrir("tok", MESTRE, 15);
    const aberto = await cf.oQueGuardar("tok");
    expect(aberto.some((i) => i.no_cofre === "06 Código e nuvem/github.com")).toBe(true);
    expect(JSON.stringify(aberto)).not.toContain("s3nh@");
  });

  it("no_cofre igual ao do Python para todo item do inventário", async () => {
    for (const i of await inventario()) {
      const item = i as { entrada?: string; tipo?: string; chave?: string };
      if (item.tipo === "memoria") expect(noCofre(item, [])).toBe("(fora do cofre)");
      else if (item.entrada) expect(noCofre(item, [item.entrada])).toBe(item.entrada);
    }
  });
});
