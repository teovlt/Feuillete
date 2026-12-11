import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** Applique les migrations SQL de apps/api/drizzle. Utilisé en dev, en CI, par les tests et au déploiement. */
export async function runMigrations(url: string) {
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    // src/db/migrate.ts → ../../drizzle ; dist/migrate.js (bundle) → ../drizzle
    const relative = import.meta.url.includes("/dist/") ? "../drizzle" : "../../drizzle";
    const migrationsFolder = process.env.MIGRATIONS_DIR ?? fileURLToPath(new URL(relative, import.meta.url));
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    await client.end({ timeout: 5 });
  }
}

const isEntrypoint = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntrypoint) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant.");
  await runMigrations(url);
  console.warn("Migrations appliquées.");
}
