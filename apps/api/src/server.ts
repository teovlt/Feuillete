import { buildApp } from "./app";
import { createDb } from "./db/client";
import { loadEnv } from "./env";

const env = loadEnv();
const { db, client } = createDb(env.DATABASE_URL);
const app = await buildApp({ env, db, scheduleJobs: true });

const shutdown = async (signal: string) => {
  app.log.info(`${signal} reçu, arrêt en cours`);
  await app.close();
  await client.end({ timeout: 5 });
  process.exit(0);
};
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ port: env.PORT, host: env.HOST });
} catch (error) {
  app.log.error(error);
  await client.end({ timeout: 5 });
  process.exit(1);
}
