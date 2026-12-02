// Proteção geral de toda resposta (a mesma do middleware do FastAPI, mais o JSON obrigatório da API):
// - Host só da lista (127.0.0.1, localhost e AMTECH_CENTRAL_HOSTS, como o nome do Tailscale);
// - em POST, PUT, PATCH e DELETE: Origin, se vier, tem de ser a própria Central (host e porta); "null" é recusado;
// - em POST, PUT, PATCH e DELETE: corpo só em JSON. Formulário de outro site não manda JSON sem pedir licença (preflight),
//   e a API não dá licença a ninguém (sem CORS). É o que substitui o cookie "pre" do login antigo.
// - cabeçalhos de segurança em tudo, e nada guardado em cache.
import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

export const METODOS_QUE_MUDAM = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function hostsPermitidos(ambiente: NodeJS.ProcessEnv = process.env): Set<string> {
  const extras = (ambiente.AMTECH_CENTRAL_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return new Set(["127.0.0.1", "localhost", ...extras]);
}

function semPorta(host: string): string {
  const h = host.trim().toLowerCase();
  if (h.startsWith("[")) return h.slice(1, h.indexOf("]"));
  return h.includes(":") ? h.slice(0, h.lastIndexOf(":")) : h;
}

function recusar(res: Response, status: number, erro: string): void {
  res.status(status).json({ erro });
}

@Injectable()
export class ProtecaoMiddleware implements NestMiddleware {
  private readonly hosts = hostsPermitidos();

  use(req: Request, res: Response, next: NextFunction): void {
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Cache-Control", "no-store");
    res.removeHeader("X-Powered-By"); // o main.ts já desliga; aqui vale também para os testes e qualquer outra montagem

    const host = req.headers.host ?? "";
    if (!this.hosts.has(semPorta(host))) return recusar(res, 400, "Host não permitido.");

    if (METODOS_QUE_MUDAM.has(req.method)) {
      const origem = req.headers.origin;
      if (origem !== undefined) {
        let mesma = false;
        try {
          mesma = origem !== "null" && new URL(origem).host.toLowerCase() === host.toLowerCase();
        } catch {
          mesma = false;
        }
        if (!mesma) return recusar(res, 403, "Origem não permitida.");
      }
      if (!req.is("application/json")) return recusar(res, 415, "Mande o pedido em JSON (Content-Type: application/json).");
    }
    next();
  }
}
