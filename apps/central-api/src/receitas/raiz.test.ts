// v2.87.1: a raiz do dev-setup é achada subindo pastas, então vale em src/ (testes) e em dist/src/ (o motor de verdade).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { acharRaiz, raizDoRepositorio } from "./allowlist.js";

const RAIZ = raizDoRepositorio();

describe("raiz do repositório", () => {
  it("de src/receitas e de dist/src/receitas chega à mesma raiz, a que tem data/central.json", () => {
    const app = join(RAIZ, "apps", "central-api");
    expect(acharRaiz(join(app, "src", "receitas"))).toBe(RAIZ);
    expect(acharRaiz(join(app, "dist", "src", "receitas"))).toBe(RAIZ);
  });

  it("fora do dev-setup não inventa uma raiz", () => {
    const fora = mkdtempSync(join(tmpdir(), "sem-raiz-"));
    try {
      expect(acharRaiz(fora)).toBeNull();
    } finally {
      rmSync(fora, { recursive: true, force: true });
    }
  });
});
