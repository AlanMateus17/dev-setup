// N3 (ADR 0031): o motor NestJS confere, sem nenhuma diferença, o que o Python assinou.
// A fixture vem do banco.py (tools/central/test_seguranca_cruzada.py --gerar), e o teste Python garante que ela não envelheceu.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { confereSenha, cortar, hashAuditoria, hashSenha, macAncora } from "./cripto.js";
import { type LinhaAuditoria, verificarCorrente } from "./corrente.js";

type Fixture = {
  chave_hex: string;
  inicio_corrente: string;
  linhas: LinhaAuditoria[];
  ancora: string;
  senha: { texto: string; hash: string };
  cortes: { entrada: string; saida: string }[];
};

const f: Fixture = JSON.parse(readFileSync(new URL("./fixtures/corrente-python.json", import.meta.url), "utf8"));
const chave = Buffer.from(f.chave_hex, "hex");
const [u, h, p] = f.ancora.split(" ");
const ancora = { ultimo: Number(u), hash: h, primeiro: Number(p) };
const ctx = { chave, ancora, assinadaDesde: ancora.primeiro };

describe("corrente de auditoria assinada pelo Python", () => {
  it("cada hash recalculado em TypeScript é igual ao do Python, linha por linha", () => {
    let anterior = f.inicio_corrente;
    for (const l of f.linhas) {
      expect(l.hash_anterior, `linha ${l.id}`).toBe(anterior);
      expect(hashAuditoria(anterior, l, l.assinatura as 1 | 2, chave), `linha ${l.id} (${l.acao})`).toBe(l.hash);
      anterior = l.hash;
    }
  });

  it("a âncora assinada pelo Python confere", () => {
    expect(macAncora(ancora.ultimo, ancora.hash, ancora.primeiro, chave)).toBe(f.ancora.split(" ")[3]);
  });

  it("a corrente inteira passa na conferência do motor novo", () => {
    expect(verificarCorrente(f.linhas, ctx)).toEqual([true, null]);
  });

  it("um caractere mudado numa linha do Python é acusado naquela linha", () => {
    const mexida = f.linhas.map((l) => (l.id === 5 ? { ...l, resultado: l.resultado + "!" } : l));
    expect(verificarCorrente(mexida, ctx)).toEqual([false, 5]);
  });

  it("os cortes em 500 caracteres são iguais aos do Python, com emoji no meio", () => {
    for (const c of f.cortes) expect(cortar(c.entrada)).toBe(c.saida);
  });
});

describe("senhas nos dois sentidos", () => {
  it("a senha gravada pelo Python entra no motor novo", async () => {
    expect(await confereSenha(f.senha.texto, f.senha.hash)).toBe(true);
    expect(await confereSenha(f.senha.texto + "x", f.senha.hash)).toBe(false);
  });

  it("a senha gravada pelo motor novo entra no Python (banco.confere_senha)", async () => {
    const guardado = await hashSenha("outra-senha-de-teste");
    const script = "import sys; sys.path.insert(0, 'tools/central'); import banco; print(banco.confere_senha(sys.argv[1], sys.argv[2]))";
    const raiz = new URL("../../../../", import.meta.url);
    const saida = execFileSync("python3", ["-I", "-c", script, "outra-senha-de-teste", guardado], { cwd: raiz, encoding: "utf8" });
    expect(saida.trim()).toBe("True");
  });

  it("hash adulterado ou com parâmetros absurdos é recusado sem travar", async () => {
    for (const ruim of ["", "scrypt$1$2", "bcrypt$x$y$z$aa$bb", `scrypt$${2 ** 30}$8$1$00$00`, "scrypt$16384$8$1$zz$00"]) {
      expect(await confereSenha("qualquer", ruim)).toBe(false);
    }
  });
});
