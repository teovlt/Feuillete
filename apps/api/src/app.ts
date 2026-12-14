import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify, { type FastifyError } from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";

import { createAuth } from "./auth";
import { type Db } from "./db/client";
import { type Deps } from "./deps";
import { type Env } from "./env";
import { type ErrorBody, HttpError } from "./lib/errors";
import { MAX_UPLOAD_BYTES } from "./lib/images";
import { logMailer, type Mailer, resendMailer } from "./lib/mailer";
import { expoPusher, type Pusher } from "./lib/push";
import { localStorage, type Storage } from "./lib/storage";
import { authPlugin } from "./plugins/auth";
import { adminRoutes } from "./routes/admin";
import { commentRoutes } from "./routes/comments";
import { feedRoutes } from "./routes/feed";
import { healthRoutes } from "./routes/health";
import { legalRoutes } from "./routes/legal";
import { ingredientRoutes } from "./routes/ingredients";
import { meRoutes } from "./routes/me";
import { notebookRoutes } from "./routes/notebooks";
import { notificationRoutes } from "./routes/notifications";
import { recipeRoutes } from "./routes/recipes";
import { reportRoutes } from "./routes/reports";
import { shoppingRoutes } from "./routes/shopping";
import { stampRoutes } from "./routes/stamps";
import { uploadRoutes } from "./routes/uploads";
import { userRoutes } from "./routes/users";
import { webRoutes } from "./routes/web";
import { scheduleEveningSuggestions } from "./services/evening";

export type BuildOptions = {
  env: Env;
  db: Db;
  storage?: Storage;
  mailer?: Mailer;
  pusher?: Pusher;
  /** Tâches planifiées (suggestion du soir) : lancées par le serveur, jamais par les tests. */
  scheduleJobs?: boolean;
};

export async function buildApp({ env, db, scheduleJobs = false, ...overrides }: BuildOptions) {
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
    bodyLimit: 1024 * 1024, // JSON uniquement ; les photos passent par POST /v1/uploads (multipart, 10 Mo)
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
      const body: ErrorBody = { error: { code: error.code, message: error.message } };
      if (error.details !== undefined) body.error.details = error.details;
      return reply.status(error.statusCode).send(body);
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

  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5 } });

  if (env.NODE_ENV !== "production") {
    // Documentation interactive de l'API, générée depuis les schémas Zod : http://localhost:4000/docs
    await app.register(swagger, {
      openapi: { info: { title: "API Feuilleté", version: "0.1.0" } },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, { routePrefix: "/docs" });
  }

  const storage = overrides.storage ?? localStorage(env.UPLOAD_DIR);
  const mailer = overrides.mailer ?? (env.RESEND_API_KEY ? resendMailer(env.RESEND_API_KEY, env.MAIL_FROM) : logMailer(app.log));
  const pusher = overrides.pusher ?? expoPusher(app.log, env.EXPO_ACCESS_TOKEN);
  const auth = createAuth(db, env, { mailer, storage });
  const deps: Deps = { db, env, auth, storage, mailer, pusher };

  await app.register(authPlugin, { auth });
  await app.register(healthRoutes, { db });
  await app.register(webRoutes, deps);
  for (const routes of [
    meRoutes,
    userRoutes,
    ingredientRoutes,
    uploadRoutes,
    recipeRoutes,
    feedRoutes,
    stampRoutes,
    commentRoutes,
    notebookRoutes,
    shoppingRoutes,
    notificationRoutes,
    reportRoutes,
    adminRoutes,
    legalRoutes,
  ]) {
    await app.register(routes, { ...deps, prefix: "/v1" });
  }

  if (scheduleJobs && env.PUSH_ENABLED) {
    const stop = scheduleEveningSuggestions(deps, app.log);
    app.addHook("onClose", async () => stop());
  }

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
