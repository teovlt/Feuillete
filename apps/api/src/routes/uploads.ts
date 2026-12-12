import { uploadSchema } from "@feuillete/shared";
import { randomUUID } from "node:crypto";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { upload } from "../db/schema";
import { mediaUrl } from "../deps";
import { HttpError } from "../lib/errors";
import { processImage } from "../lib/images";
import { type RouteOptions, viewerId, writeLimit } from "./_shared";

/**
 * Envoi d'une photo (recette, étape, tampon, profil) en multipart, champ « file ».
 * Taille limitée à 10 Mo, vrai format vérifié, image réencodée sans métadonnées (failles 3 et 8 de l'audit).
 * La clé renvoyée se joint ensuite à une recette ou un profil ; seule la personne qui l'a envoyée peut l'utiliser.
 */
export const uploadRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env, storage }) => {
  app.addHook("preHandler", app.requireSession);

  app.post("/uploads", { config: writeLimit(30), schema: { response: { 201: uploadSchema } } }, async (request, reply) => {
    if (!request.isMultipart()) throw new HttpError(415, "MULTIPART_REQUIRED", "Envoie la photo en multipart (champ « file »).");
    const file = await request.file();
    if (!file || file.fieldname !== "file") throw new HttpError(400, "FILE_REQUIRED", "Aucune photo reçue.");
    let buffer: Buffer;
    try {
      buffer = await file.toBuffer();
    } catch {
      throw new HttpError(413, "FILE_TOO_LARGE", "Photo trop lourde (10 Mo maximum).");
    }
    const image = await processImage(buffer);
    const userId = viewerId(request);
    const key = `u/${userId}/${randomUUID()}.webp`;
    await storage.put(key, image.data);
    await db.insert(upload).values({ key, userId, width: image.width, height: image.height, bytes: image.data.length });
    return reply.status(201).send({ key, url: mediaUrl(env, key)!, width: image.width, height: image.height });
  });
};
