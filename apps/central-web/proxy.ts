// Cabeçalhos de segurança da tela (ADR 0031, N5): CSP com nonce novo a cada página, sem script inline sem nonce.
// O Next lê o nonce do cabeçalho Content-Security-Policy do pedido e o põe nos próprios scripts.
import { type NextRequest, NextResponse } from "next/server";

export function politica(nonce: string, desenvolvimento: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desenvolvimento ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${desenvolvimento ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
  ].join("; ");
}

export function proxy(pedido: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = politica(nonce, process.env.NODE_ENV !== "production");
  const cabecalhos = new Headers(pedido.headers);
  cabecalhos.set("x-nonce", nonce);
  cabecalhos.set("content-security-policy", csp);
  const resposta = NextResponse.next({ request: { headers: cabecalhos } });
  resposta.headers.set("Content-Security-Policy", csp);
  resposta.headers.set("X-Frame-Options", "DENY");
  resposta.headers.set("X-Content-Type-Options", "nosniff");
  resposta.headers.set("Referrer-Policy", "same-origin");
  resposta.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  resposta.headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
  resposta.headers.set("Cache-Control", "no-store");
  return resposta;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|fontes|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
