import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./test/global-setup.ts"],
    setupFiles: ["./test/setup.ts"],
    // Les tests partagent une base Postgres : on les exécute l'un après l'autre.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
