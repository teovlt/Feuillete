/**
 * Textes de l'app, en français (langue de référence). Une autre langue = un fichier de même forme (`Messages`)
 * ajouté dans `CATALOGS` (lib/i18n.ts). Les textes sont rangés par écran ou par composant ; `{nom}` est remplacé
 * par la valeur passée à `t()`.
 */
export const fr = {
  tabs: {
    home: "Accueil",
    search: "Rechercher",
    create: "Créer",
    shopping: "Courses",
    profile: "Profil",
  },
  errors: {
    network: "Impossible de joindre le serveur.",
    generic: "Une erreur est survenue.",
    http: "Erreur {status}",
  },
  time: {
    justNow: "à l'instant",
    minutesAgo: "il y a {n} min",
    hoursAgo: "il y a {n} h",
    yesterday: "hier",
    daysAgo: "il y a {n} j",
  },
};

type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
/** Forme que doit respecter chaque langue : mêmes clés, textes libres. */
export type Messages = Shape<typeof fr>;
