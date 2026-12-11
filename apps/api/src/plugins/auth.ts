import { fromNodeHeaders } from "better-auth/node";
import { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import fp from "fastify-plugin";

import { type Auth } from "../auth";
import { HttpError } from "../lib/errors";

type Session = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;

declare module "fastify" {
  interface FastifyInstance {
    auth: Auth;
    /** À utiliser en preHandler : refuse la requête (401) sans session valide. */
    requireSession: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    session: Session | null;
  }
}

/** Monte Better Auth sous /api/auth/* et expose la session de l'utilisateur aux routes. */
export const authPlugin = fp<{ auth: Auth }>(
  async (app: FastifyInstance, { auth }) => {
    app.decorate("auth", auth);
    app.decorateRequest("session", null);

    app.route({
      method: ["GET", "POST"],
      url: "/api/auth/*",
      config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
      async handler(request, reply) {
        const url = new URL(request.url, auth.options.baseURL);
        const headers = fromNodeHeaders(request.headers);
        const hasBody = request.method !== "GET" && request.body !== undefined && request.body !== null;
        const body = hasBody ? (typeof request.body === "string" ? request.body : JSON.stringify(request.body)) : undefined;
        if (hasBody && typeof request.body !== "string") headers.set("content-type", "application/json");

        const response = await auth.handler(new Request(url, { method: request.method, headers, body }));

        reply.status(response.status);
        response.headers.forEach((value, key) => {
          if (key !== "set-cookie") reply.header(key, value);
        });
        const cookies = response.headers.getSetCookie();
        if (cookies.length > 0) reply.header("set-cookie", cookies);
        return reply.send(response.body ? await response.text() : null);
      },
    });

    app.decorate("requireSession", async (request: FastifyRequest) => {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
      if (!session) throw new HttpError(401, "UNAUTHORIZED", "Connecte-toi pour continuer.");
      request.session = session;
    });
  },
  { name: "auth" },
);
