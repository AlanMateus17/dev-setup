// Vitest com SWC: o esbuild do Vite não emite os metadados de decorator que o NestJS usa na injeção.
import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    testTimeout: 15000,
  },
});
