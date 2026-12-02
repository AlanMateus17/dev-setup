// Criptografia da Central (ADR 0031, N3), igual à do Python (tools/central/banco.py) byte a byte:
// o motor novo confere senhas e a corrente de auditoria que o Python gravou (fixture em ./fixtures/corrente-python.json).
import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (senha: string, sal: Buffer, tamanho: number, opcoes: object) => Promise<Buffer>;

export const SENHA_MINIMA = 12;
export const INICIO_CORRENTE = "0".repeat(64);
const SCRYPT = { N: 2 ** 14, r: 8, p: 1, dklen: 32 };
// 128 · N · r = 16 MB por cálculo; o limite padrão do Node (32 MB) já basta, mas fica explícito.
const MEMORIA_SCRYPT = 64 * 1024 * 1024;

/** Mesmo formato do Python: scrypt$N$r$p$sal_hex$hash_hex. Uma senha gravada por um confere no outro. */
export async function hashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const h = await scrypt(senha, sal, SCRYPT.dklen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: MEMORIA_SCRYPT });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${sal.toString("hex")}$${h.toString("hex")}`;
}

export async function confereSenha(senha: string, guardado: string): Promise<boolean> {
  const partes = guardado.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;
  const [, n, r, p, sal, h] = partes;
  if (!/^[0-9a-f]+$/.test(sal) || !/^[0-9a-f]+$/.test(h) || h.length % 2 !== 0 || h.length === 0) return false;
  const N = Number(n), R = Number(r), P = Number(p);
  // Parâmetros absurdos num hash adulterado não podem travar o motor.
  if (![N, R, P].every(Number.isSafeInteger) || N > 2 ** 20 || R > 32 || P > 16 || N < 2) return false;
  try {
    const calc = await scrypt(senha, Buffer.from(sal, "hex"), h.length / 2, { N, r: R, p: P, maxmem: MEMORIA_SCRYPT });
    return timingSafeEqual(calc, Buffer.from(h, "hex"));
  } catch {
    return false;
  }
}

export function sha256Hex(texto: string): string {
  return createHash("sha256").update(texto, "utf8").digest("hex");
}

/** Igual ao secrets.token_urlsafe(32) do Python: 32 bytes aleatórios em base64url sem "=". */
export function tokenAleatorio(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function iguaisEmTempoConstante(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8"), y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Corta em caracteres (pontos de código), como o texto[:500] do Python, e não em unidades UTF-16 do JavaScript. */
export function cortar(texto: string, limite = 500): string {
  const pontos = Array.from(texto.toWellFormed());
  return pontos.length <= limite ? texto.toWellFormed() : pontos.slice(0, limite).join("");
}

export const CAMPOS_AUDITORIA = ["quando", "organizacao_id", "usuario_id", "origem", "acao", "alvo", "nivel", "resultado"] as const;
export type CamposAuditoria = {
  quando: string;
  organizacao_id: number | null;
  usuario_id: number | null;
  origem: string;
  acao: string;
  alvo: string;
  nivel: string;
  resultado: string;
};

/** json.dumps(campos, ensure_ascii=False, sort_keys=True, separators=(",", ":")) do Python, em JavaScript. */
export function jsonCanonico(campos: CamposAuditoria): string {
  const ordenado: Record<string, unknown> = {};
  for (const chave of [...CAMPOS_AUDITORIA].sort()) {
    const v = campos[chave];
    ordenado[chave] = typeof v === "string" ? v.toWellFormed() : v;
  }
  return JSON.stringify(ordenado);
}

/** assinatura 1: SHA-256 puro (linhas antigas, antes da chave); 2: HMAC-SHA256 com a chave fora do banco. */
export function hashAuditoria(anterior: string, campos: CamposAuditoria, assinatura: 1 | 2, chave?: Buffer): string {
  const texto = anterior + jsonCanonico(campos);
  if (assinatura === 1) return sha256Hex(texto);
  if (!chave) throw new Error("a assinatura 2 precisa da chave da auditoria");
  return createHmac("sha256", chave).update(texto, "utf8").digest("hex");
}

export function macAncora(ultimo: number, hash: string, primeiro: number, chave: Buffer): string {
  return createHmac("sha256", chave).update(`${ultimo} ${hash} ${primeiro}`, "utf8").digest("hex");
}

/** Hora local sem fuso e sem frações, como o datetime.now().isoformat(timespec="seconds") do Python. */
export function isoLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
