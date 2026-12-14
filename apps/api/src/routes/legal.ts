import { LEGAL_DOCS, legalDocument, legalDocumentSchema } from "@feuillete/shared";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { type RouteOptions } from "./_shared";
import { legalInfo } from "./web";

/** Textes légaux pour l'écran de l'app (le même texte que les pages web) : publics, lus avant l'inscription. */
export const legalRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { env }) => {
  app.get(
    "/legal/:doc",
    { schema: { params: z.object({ doc: z.enum(LEGAL_DOCS) }), response: { 200: legalDocumentSchema } } },
    async (request) => legalDocument(request.params.doc, legalInfo(env)),
  );
};
