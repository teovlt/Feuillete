import { z } from "zod";

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("0.0.0.0"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.url(),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET doit faire au moins 32 caractères."),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  GOOGLE_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Dossier des photos envoyées (stockage local ; un stockage objet viendra avec l'hébergement). */
  UPLOAD_DIR: z.string().default("./uploads"),
  /** Adresse publique des pages de partage (feuillete.app quand le domaine sera pris). Par défaut l'API elle-même. */
  SHARE_BASE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  /** Emails (mot de passe oublié) : sans clé Resend, ils sont seulement écrits dans les journaux. */
  MAIL_FROM: z.string().default("Feuilleté <bonjour@feuillete.app>"),
  RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Notifications push (service Expo). Le jeton d'accès est facultatif. */
  PUSH_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  EXPO_ACCESS_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  /**
   * Pages légales (confidentialité, conditions, suppression du compte) : éditeur, email de contact public et hébergeur.
   * À remplir avant la publication sur Google Play ; vides, les pages affichent « à compléter ».
   */
  LEGAL_PUBLISHER: z.preprocess(emptyToUndefined, z.string().optional()),
  CONTACT_EMAIL: z.preprocess(emptyToUndefined, z.email().optional()),
  LEGAL_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Empreintes SHA-256 du certificat de signature Android, séparées par des virgules (liens qui ouvrent l'app). */
  ANDROID_CERT_FINGERPRINTS: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Configuration invalide :\n${details}`);
  }
  return parsed.data;
}
