import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyError } from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";

import { createAuth } from "./auth";
import { type Db } from "./db/client";
import { type Env } from "./env";
import { type ErrorBody, HttpError } from "./lib/errors";
import { authPlugin } from "./plugins/auth";
import { healthRoutes } from "./routes/health";
import { meRoutes } from "./routes/me";

export async function buildApp({ env, db }: { env: Env; db: Db }) {
  const app = Fastify({
    logger:
      env.NODE_ENV === "test"
        ? false
        : {
            level: env.LOG_LEVEL,
            redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
            ...(env.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
          },
    trustProxy: env.NODE_ENV === "production",
    bodyLimit: 1024 * 1024, // les photos passent par des URL pré-signées, jamais par l'API
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  });
  await app.register(rateLimit, {
    global: true,
    max: env.NODE_ENV === "test" ? 10_000 : 300,
    timeWindow: "1 minute",
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof HttpError) {
      return reply.status(error.statusCode).send({ error: { code: error.code, message: error.message } } satisfies ErrorBody);
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply
        .status(400)
        .send({ error: { code: "VALIDATION_ERROR", message: "Requête invalide.", details: error.validation } } satisfies ErrorBody);
    }
    if (error.statusCode === 429) {
      return reply
        .status(429)
        .send({ error: { code: "RATE_LIMITED", message: "Trop de requêtes, réessaie dans un instant." } } satisfies ErrorBody);
    }
    const status = error.statusCode && error.statusCode < 500 ? error.statusCode : 500;
    if (status >= 500) request.log.error({ err: error }, "erreur serveur");
    return reply.status(status).send({
      error: {
        code: status >= 500 ? "INTERNAL" : (error.code ?? "BAD_REQUEST"),
        message: status >= 500 ? "Erreur interne." : error.message,
      },
    } satisfies ErrorBody);
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: "NOT_FOUND", message: "Introuvable." } } satisfies ErrorBody),
  );

  await app.register(authPlugin, { auth: createAuth(db, env) });
  await app.register(healthRoutes, { db });
  await app.register(meRoutes, { db });

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
