// N5 de ponta a ponta (ADR 0031): entrar, Boas-vindas, Início, responder um pedido, Ajustes e sair, no computador e no celular.
// Os usuários alan (dono) e maria (pessoa comum) e o pedido de backup são criados pelo nextweb.py antes de rodar.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";

const SENHA = process.env.E2E_SENHA ?? "";
const TERMOS: string[] = JSON.parse(readFileSync(join(process.cwd(), "..", "..", "data", "coerencia.json"), "utf8")).telas_comuns.termos_proibidos;

async function semTermoProibido(page: Page) {
  const texto = (await page.locator("body").innerText()).toLowerCase();
  for (const t of TERMOS) expect(texto, `termo proibido "${t}" em ${page.url()}`).not.toContain(t.toLowerCase());
}

async function semRolagemDeLado(page: Page) {
  const largura = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(largura[0], "a página não rola para o lado").toBeLessThanOrEqual(largura[1]);
}

async function entrar(page: Page, usuario: string) {
  await page.goto("/entrar");
  await page.getByLabel("Nome de usuário").fill(usuario);
  await page.getByLabel("Senha").fill(SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/entrar")); // espera o login terminar antes do próximo passo
}

test.describe.configure({ mode: "serial" });

test("senha errada mostra o erro em português e não entra", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel("Nome de usuário").fill("alan");
  await page.getByLabel("Senha").fill("senha-errada-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  // O Next tem um anunciador de rota próprio com role=alert: aqui vale o aviso da tela.
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("Usuário ou senha incorretos");
  await semTermoProibido(page);
});

test("primeiro acesso: Boas-vindas, Início só com as áreas escolhidas e Texto maior", async ({ page }, info) => {
  const erros: string[] = [];
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await entrar(page, info.project.name === "computador" ? "alan" : "ana");
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await semTermoProibido(page);
  await semRolagemDeLado(page);
  await page.getByRole("button", { name: /Organizar a vida/ }).click();
  await page.getByRole("button", { name: "Texto maior" }).click();
  await page.getByRole("button", { name: "Começar" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^(Bom dia|Boa tarde|Boa noite), (Alan|Ana)$/);
  await expect(page.locator("html")).toHaveClass(/texto-maior/);
  await expect(page.getByRole("heading", { name: "Continuar de onde parou" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Para hoje" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Próxima aula para dar" })).toHaveCount(0);
  await semTermoProibido(page);
  await semRolagemDeLado(page);
  expect(erros, "sem erro no console (CSP inclusive)").toEqual([]);
});

test("menu: trilho no computador, barra no celular", async ({ page }, info) => {
  await entrar(page, info.project.name === "computador" ? "alan" : "ana");
  const computador = info.project.name === "computador";
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible({ visible: computador });
  await expect(page.getByRole("navigation", { name: "Menu do celular" })).toBeVisible({ visible: !computador });
  const menu = page.getByRole("navigation", { name: computador ? "Menu principal" : "Menu do celular" });
  await menu.getByRole("link", { name: "Aprender" }).click();
  await expect(page.getByText("Esta área está sendo preparada")).toBeVisible();
  await semTermoProibido(page);
});

test("o dono responde um pedido no Início e a resposta fica gravada", async ({ page }, info) => {
  test.skip(info.project.name !== "computador", "o pedido de teste é um só");
  await entrar(page, "alan");
  const caixa = page.getByRole("region", { name: "Precisa da sua resposta" });
  await expect(caixa.getByText("Backup agora")).toBeVisible();
  await caixa.getByRole("button", { name: "Agora não" }).click();
  await expect(caixa.getByRole("status")).toContainText("ficou para depois");
  await page.reload();
  await expect(page.getByRole("region", { name: "Precisa da sua resposta" })).toContainText("Tudo respondido");
});

test("a pessoa comum vê a espera, sem botões de aprovar", async ({ page }, info) => {
  test.skip(info.project.name !== "celular", "basta num aparelho");
  await entrar(page, "maria");
  await page.getByRole("button", { name: /Estudar/ }).click(); // desmarca o padrão
  await page.getByRole("button", { name: /Organizar a vida/ }).click();
  await page.getByRole("button", { name: "Começar" }).click();
  await expect(page.getByRole("heading", { name: "Esperando o dono aprovar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pode fazer" })).toHaveCount(0);
  await semTermoProibido(page);
});

test("Ajustes: Alto contraste fica gravado, e Sair volta para a entrada", async ({ page }, info) => {
  await entrar(page, info.project.name === "computador" ? "alan" : "ana");
  await page.goto("/ajustes");
  await semTermoProibido(page);
  await semRolagemDeLado(page);
  await page.getByRole("button", { name: "Alto contraste" }).click();
  await expect(page.getByRole("status")).toContainText("Guardado");
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/alto-contraste/);
  await expect(page.getByRole("button", { name: "Alto contraste" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Alto contraste" }).click(); // deixa como estava para o outro aparelho
  await expect(page.getByRole("status")).toContainText("Guardado");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
});

test("CSP com nonce em toda página e todo script com o nonce", async ({ page, request }) => {
  const r = await request.get("/entrar");
  const csp = r.headers()["content-security-policy"] ?? "";
  const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
  expect(nonce, "a CSP traz um nonce").toBeTruthy();
  expect(csp).not.toContain("unsafe-inline");
  expect(r.headers()["x-frame-options"]).toBe("DENY");
  const outro = /'nonce-([^']+)'/.exec((await request.get("/entrar")).headers()["content-security-policy"] ?? "")?.[1];
  expect(outro, "nonce novo a cada página").not.toBe(nonce);
  await page.goto("/entrar");
  const semNonce = await page.evaluate(() => [...document.scripts].filter((s) => !s.nonce && !s.src.includes("/_next/")).length);
  expect(semNonce).toBe(0);
});
