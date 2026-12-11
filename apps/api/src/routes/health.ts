import { healthSchema } from "@feuillete/shared";
import { sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { type Db } from "../db/client";

export const API_VERSION = "0.1.0";

export const healthRoutes: FastifyPluginAsyncZod<{ db: Db }> = async (app, { db }) => {
  app.get(
    "/health",
    { schema: { response: { 200: healthSchema, 503: healthSchema } }, config: { rateLimit: false } },
    async (_request, reply) => {
      try {
        await db.execute(sql`select 1`);
        return { status: "ok" as const, db: "up" as const, version: API_VERSION };
      } catch (error) {
        app.log.error({ err: error }, "health: base de données injoignable");
        return reply.status(503).send({ status: "degraded", db: "down", version: API_VERSION });
      }
    },
  );
};
