// Chave e âncora da auditoria, fora do banco e fora do Git (ADR 0023, mantida na ADR 0031).
// A chave é a mesma do Python (central-auditoria.key): o motor novo confere as linhas que o Python assinou.
// A âncora do Postgres é outra (central-auditoria-pg.ancora): enquanto o FastAPI grava a corrente do nucleo.db,
// cada banco tem a sua corrente e a sua âncora, e uma nunca derruba a outra.
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, linkSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { macAncora, iguaisEmTempoConstante } from "./cripto.js";

export const ARQ_CHAVE = "central-auditoria.key";
export const ARQ_ANCORA = "central-auditoria-pg.ancora";

export function pastaSegredos(): string {
  const p = process.env.AMTECH_CENTRAL_SEGREDOS || join(homedir(), ".config", "amtech");
  mkdirSync(p, { recursive: true, mode: 0o700 });
  return p;
}

export function chaveExiste(): boolean {
  return existsSync(join(pastaSegredos(), ARQ_CHAVE));
}

function temporario(pasta: string, prefixo: string): string {
  return join(pasta, `${prefixo}${process.pid}-${randomBytes(6).toString("hex")}`);
}

/** Cria a chave uma vez só, mesmo com vários processos: grava num temporário e liga no lugar (link falha se outro chegou antes). */
export function chaveAuditoria(): Buffer {
  const pasta = pastaSegredos();
  const arq = join(pasta, ARQ_CHAVE);
  if (!existsSync(arq)) {
    const tmp = temporario(pasta, ".chave-");
    writeFileSync(tmp, randomBytes(32).toString("hex"), { mode: 0o600, flag: "wx" });
    try {
      linkSync(tmp, arq);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    } finally {
      unlinkSync(tmp);
    }
  }
  const texto = readFileSync(arq, "utf8").trim();
  const chave = /^[0-9a-f]+$/i.test(texto) ? Buffer.from(texto, "hex") : Buffer.alloc(0);
  if (chave.length < 32) throw new Error(`chave da auditoria inválida em ${arq}`);
  return chave;
}

export type Ancora = { ultimo: number; hash: string; primeiro: number };

/** A âncora só vale se a assinatura dela bater com a chave; senão, null (apagada ou falsificada). */
export function lerAncora(chave: Buffer): Ancora | null {
  let texto: string;
  try {
    texto = readFileSync(join(pastaSegredos(), ARQ_ANCORA), "utf8");
  } catch {
    return null;
  }
  const partes = texto.trim().split(/\s+/);
  if (partes.length !== 4) return null;
  const [u, hash, p, mac] = partes;
  const ultimo = Number(u), primeiro = Number(p);
  if (!Number.isSafeInteger(ultimo) || !Number.isSafeInteger(primeiro)) return null;
  return iguaisEmTempoConstante(mac, macAncora(ultimo, hash, primeiro, chave)) ? { ultimo, hash, primeiro } : null;
}

/** Temporário único na mesma pasta e troca atômica (rename): duas gravações ao mesmo tempo não se atrapalham. */
export function gravarAncora(a: Ancora, chave: Buffer): void {
  const pasta = pastaSegredos();
  const tmp = temporario(pasta, ".ancora-");
  writeFileSync(tmp, `${a.ultimo} ${a.hash} ${a.primeiro} ${macAncora(a.ultimo, a.hash, a.primeiro, chave)}\n`, { mode: 0o600 });
  chmodSync(tmp, 0o600);
  renameSync(tmp, join(pasta, ARQ_ANCORA));
}
