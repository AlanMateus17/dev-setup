// Conversa com o motor NestJS (ADR 0031, N5), só pelo servidor: o navegador nunca fala com a API nem recebe segredo.
// O cookie de sessão é o mesmo do motor (HttpOnly, SameSite=Strict); a tela só o repassa.
import { cookies, headers } from "next/headers";
import type { z } from "zod";
import { AprovacoesSchema, ErroSchema, EuSchema, type MudarEu, SessaoSchema } from "./contratos";

export const COOKIE_SESSAO = "central_sessao";
const SETE_DIAS_S = 7 * 24 * 60 * 60;
const TOKEN = /^[A-Za-z0-9_-]{20,100}$/;

function base(): string {
  return process.env.CENTRAL_API_URL ?? "http://127.0.0.1:8701";
}

/** Erro que a tela mostra como veio do motor (já em português) ou com um texto padrão. */
export class ErroMotor extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

type Pedido = { metodo?: "GET" | "POST" | "PUT"; corpo?: unknown; csrf?: string };

async function pedir(caminho: string, p: Pedido = {}): Promise<Response> {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  const h: Record<string, string> = { accept: "application/json" };
  if (token && TOKEN.test(token)) h.cookie = `${COOKIE_SESSAO}=${token}`;
  if (p.corpo !== undefined) h["content-type"] = "application/json";
  if (p.csrf) h["x-csrf-token"] = p.csrf;
  try {
    return await fetch(`${base()}${caminho}`, {
      method: p.metodo ?? "GET",
      headers: h,
      body: p.corpo === undefined ? undefined : JSON.stringify(p.corpo),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ErroMotor(503, "A Minha AMtech não está respondendo agora. Tente de novo em instantes.");
  }
}

async function json<T>(r: Response, schema: z.ZodType<T>): Promise<T> {
  const corpo: unknown = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = ErroSchema.safeParse(corpo);
    throw new ErroMotor(r.status, e.success ? e.data.erro : "Algo deu errado. Tente de novo.");
  }
  return schema.parse(corpo);
}

/** Quem está na sessão, ou null sem sessão. */
export async function lerSessao() {
  if (!(await cookies()).has(COOKIE_SESSAO)) return null;
  const r = await pedir("/api/sessao");
  if (r.status === 401) return null;
  return json(r, SessaoSchema);
}

/** Perfis e conforto de quem entrou, ou null sem sessão. */
export async function lerEu() {
  if (!(await cookies()).has(COOKIE_SESSAO)) return null;
  const r = await pedir("/api/eu");
  if (r.status === 401) return null;
  return json(r, EuSchema);
}

async function csrf(): Promise<string> {
  const s = await lerSessao();
  if (!s) throw new ErroMotor(401, "Entre de novo: a sessão acabou.");
  return s.csrf;
}

export async function mudarEu(m: MudarEu) {
  return json(await pedir("/api/eu", { metodo: "PUT", corpo: m, csrf: await csrf() }), EuSchema);
}

export async function lerAprovacoes() {
  return json(await pedir("/api/aprovacoes"), AprovacoesSchema);
}

export async function decidir(id: string, acao: "aprovar" | "recusar"): Promise<void> {
  const r = await pedir(`/api/aprovacoes/${encodeURIComponent(id)}`, { metodo: "POST", corpo: { acao }, csrf: await csrf() });
  if (r.ok) return;
  const e = ErroSchema.safeParse(await r.json().catch(() => ({})));
  throw new ErroMotor(r.status, e.success ? e.data.erro : "Não deu para responder agora. Tente de novo.");
}

/** O token que o motor mandou no Set-Cookie do login (o resto do cookie a tela monta igual). */
export function tokenDoSetCookie(setCookie: string | null): string | null {
  const m = /(?:^|,\s*)central_sessao=([A-Za-z0-9_-]{20,100})/.exec(setCookie ?? "");
  return m ? m[1] : null;
}

async function seguro(): Promise<boolean> {
  // Pelo Tailscale (tailscale serve) a página chega em https; aí o cookie só anda em https.
  return (await headers()).get("x-forwarded-proto") === "https";
}

export async function entrar(usuario: string, senha: string): Promise<void> {
  const r = await pedir("/api/login", { metodo: "POST", corpo: { usuario, senha } });
  await json(r, SessaoSchema);
  const token = tokenDoSetCookie(r.headers.get("set-cookie"));
  if (!token) throw new ErroMotor(502, "Não deu para abrir a sessão. Tente de novo.");
  (await cookies()).set(COOKIE_SESSAO, token, { httpOnly: true, sameSite: "strict", path: "/", secure: await seguro(), maxAge: SETE_DIAS_S });
}

export async function sair(): Promise<void> {
  try {
    await pedir("/api/sair", { metodo: "POST", corpo: {}, csrf: await csrf() });
  } finally {
    (await cookies()).delete(COOKIE_SESSAO);
  }
}
