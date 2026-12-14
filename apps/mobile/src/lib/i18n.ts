import { getLocales } from "expo-localization";

import { fr, type Messages } from "./messages/fr";

/**
 * Langue de l'app (docs/SPEC.md : français au lancement, prête pour l'anglais). La langue du téléphone est retenue
 * si l'app la propose, sinon le français. Ajouter une langue : un catalogue `Messages` dans `CATALOGS`.
 */
const CATALOGS = { fr } satisfies Record<string, Messages>;
export type Locale = keyof typeof CATALOGS;
export const DEFAULT_LOCALE: Locale = "fr";
export const SUPPORTED_LOCALES = Object.keys(CATALOGS) as Locale[];

/** Balise utilisée par Intl (dates, nombres, tri) pour chaque langue. */
const INTL_TAGS: Record<Locale, string> = { fr: "fr-FR" };

/** Première langue du téléphone que l'app sait parler. */
export function pickLocale(languageCodes: readonly (string | null | undefined)[]): Locale {
  for (const code of languageCodes) {
    const c = code?.toLowerCase();
    if (c && c in CATALOGS) return c as Locale;
  }
  return DEFAULT_LOCALE;
}

function deviceLanguages(): (string | null)[] {
  try {
    return getLocales().map((l) => l.languageCode);
  } catch {
    return [];
  }
}

export const locale: Locale = pickLocale(deviceLanguages());
export const intlLocale = INTL_TAGS[locale];

/** Toutes les clés « a.b » des catalogues. */
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type MessageKey = Leaves<Messages>;

function lookup(messages: Messages, key: string): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
  return typeof node === "string" ? node : undefined;
}

/** Texte traduit ; `{nom}` est remplacé par `params.nom`. Une clé absente d'une langue retombe sur le français. */
export function translate(lang: Locale, key: MessageKey, params: Record<string, string | number> = {}): string {
  const text = lookup(CATALOGS[lang], key) ?? lookup(CATALOGS[DEFAULT_LOCALE], key) ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export const t = (key: MessageKey, params?: Record<string, string | number>) => translate(locale, key, params);

/** Nombre écrit à la façon de la langue : 1 280 → « 1 280 ». */
export const formatNumber = (n: number, options?: Intl.NumberFormatOptions) => n.toLocaleString(intlLocale, options);
