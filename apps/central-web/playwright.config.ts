// Ponta a ponta da tela (ADR 0031, N5): motor NestJS compilado + Next.js de produção + Postgres descartável.
// Quem prepara o banco, os usuários e as variáveis é o tools/central/nextweb.py e2e (just central-web e2e).
import { defineConfig, devices } from "@playwright/test";

const API = Number(process.env.E2E_API_PORTA ?? 18701);
const WEB = Number(process.env.E2E_WEB_PORTA ?? 18710);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${WEB}`, trace: "off" },
  projects: [
    { name: "computador", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node ../central-api/dist/src/main.js",
      url: `http://127.0.0.1:${API}/api/saude`,
      env: { CENTRAL_API_PORTA: String(API) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx next start --hostname 127.0.0.1 --port ${WEB}`,
      url: `http://127.0.0.1:${WEB}/entrar`,
      env: { CENTRAL_API_URL: `http://127.0.0.1:${API}` },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
