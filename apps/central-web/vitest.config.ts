// Testes de componente e de linguagem (ADR 0031, N5). Os de ponta a ponta ficam no Playwright (e2e/).
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules", ".next", "e2e"],
    environment: "jsdom",
    testTimeout: 15000,
  },
});
