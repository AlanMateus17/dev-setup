// Conferência do motor compilado (v2.87.1): os testes rodam o src/, mas o just central-api iniciar roda o dist/.
// Uma diferença entre os dois (como a raiz errada que deu 500 no /api/rodar) só aparece aqui.
import { existsSync } from "node:fs";
import { join } from "node:path";

delete process.env.AMTECH_RAIZ;
const { carregar, raizDoRepositorio } = await import("../dist/src/receitas/allowlist.js");
const raiz = raizDoRepositorio();
const problemas = [];
if (!existsSync(join(raiz, "justfile"))) problemas.push(`raiz errada no build: ${raiz}`);
else if (Object.keys(carregar().receitas ?? {}).length === 0) problemas.push("data/central.json sem receitas");
if (problemas.length) {
  console.error(`Motor compilado com problema: ${problemas.join("; ")}`);
  process.exit(1);
}
console.log("Motor compilado conferido: acha o dev-setup e lê a allowlist.");
