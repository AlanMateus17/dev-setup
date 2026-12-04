// Tela da Central (ADR 0031, N5). Os cabeçalhos de segurança e a CSP com nonce ficam no proxy.ts.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const aqui = dirname(fileURLToPath(import.meta.url));

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // A raiz do repositório: a tela lê data/coerencia.json (termos proibidos) e data/tokens-marca.json pelo servidor.
  outputFileTracingRoot: join(aqui, "..", ".."),
  turbopack: { root: join(aqui, "..", "..") },
};

export default config;
