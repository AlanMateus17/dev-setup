// CSP com nonce e cookie de sessão (ADR 0031, item 5 da 0030: "segurança que não pode piorar").
import { describe, expect, it } from "vitest";
import { tokenDoSetCookie } from "@/lib/api";
import { politica } from "../proxy";

describe("CSP", () => {
  it("em produção: script só com nonce, sem unsafe-inline nem unsafe-eval, sem moldura de fora", () => {
    const p = politica("abc123", false);
    expect(p).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(p).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(p).toContain("frame-ancestors 'none'");
    expect(p).toContain("object-src 'none'");
    expect(p).toContain("form-action 'self'");
  });

  it("o eval só existe no modo de desenvolvimento (recarga do Next)", () => {
    expect(politica("x", true)).toContain("'unsafe-eval'");
  });
});

describe("cookie de sessão", () => {
  it("pega o token do Set-Cookie do motor e recusa formato estranho", () => {
    const t = "A".repeat(43);
    expect(tokenDoSetCookie(`central_sessao=${t}; Max-Age=604800; Path=/; HttpOnly; SameSite=Strict`)).toBe(t);
    expect(tokenDoSetCookie("central_sessao=curto; Path=/")).toBeNull();
    expect(tokenDoSetCookie(null)).toBeNull();
  });
});
