import { defineConfig } from "tsup";

export default defineConfig({
  entry: { server: "src/server.ts", migrate: "src/db/migrate.ts", seed: "src/db/seed.ts", "admin-grant": "src/db/admin-grant.ts" },
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // Le paquet partagé est en TypeScript source : on l'embarque dans le bundle.
  noExternal: ["@feuillete/shared"],
});
