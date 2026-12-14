import { z } from "zod";

import { APP_NAME, AUTO_HIDE_REPORT_THRESHOLD } from "./constants";

/**
 * Textes légaux : une seule source pour les pages web (exigées par Google Play) et l'écran de l'app.
 * L'éditeur, l'email de contact et l'hébergeur viennent de la configuration de l'API (LEGAL_PUBLISHER,
 * CONTACT_EMAIL, LEGAL_HOST). Changer un texte : mettre à jour LEGAL_UPDATED_AT.
 */
export const LEGAL_DOCS = ["confidentialite", "conditions"] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];
export const LEGAL_UPDATED_AT = "2026-12-14";

export type LegalInfo = { publisher: string; contact: string; host: string };

export const legalSectionSchema = z.object({ heading: z.string(), paragraphs: z.array(z.string()), items: z.array(z.string()) });
export const legalDocumentSchema = z.object({
  doc: z.enum(LEGAL_DOCS),
  title: z.string(),
  updatedAt: z.string(),
  intro: z.string(),
  sections: z.array(legalSectionSchema),
});
export type LegalSection = z.infer<typeof legalSectionSchema>;
export type LegalDocument = z.infer<typeof legalDocumentSchema>;

const section = (heading: string, paragraphs: string[], items: string[] = []): LegalSection => ({ heading, paragraphs, items });

function privacy({ publisher, contact, host }: LegalInfo): LegalDocument {
  return {
    doc: "confidentialite",
    title: "Politique de confidentialité",
    updatedAt: LEGAL_UPDATED_AT,
    intro: `${APP_NAME} est un carnet de recettes à partager avec ses proches. Cette page dit quelles données l'app utilise, pourquoi, avec qui elles sont partagées et comment exercer tes droits. Pas de publicité, pas de revente de données.`,
    sections: [
      section("Qui est responsable", [
        `${APP_NAME} est édité par ${publisher}, responsable du traitement de tes données. Pour toute question ou demande : ${contact}.`,
      ]),
      section(
        "Ce qu'on collecte",
        ["Seulement ce dont l'app a besoin pour fonctionner :"],
        [
          "Ton compte : email, nom affiché, @pseudo, mot de passe (gardé sous forme hachée, jamais lisible) ou ton identifiant Google si tu te connectes avec Google, photo de profil, bio et ville si tu les remplis.",
          "Tes préférences : régimes, allergies et intolérances, envies, ingrédients de base, réglages des notifications et du thème. Les allergies ne servent qu'à filtrer les recettes qu'on te propose.",
          "Ce que tu publies : recettes, photos, tampons « Je l'ai fait » (note, avis, astuce), commentaires, carnets, liste de courses.",
          "Tes liens avec les autres : abonnements, demandes d'abonnement, comptes bloqués, signalements que tu fais ou qui te concernent.",
          "Le fonctionnement technique : le jeton qui permet de t'envoyer des notifications, et pour chaque session de connexion l'adresse IP et le type d'appareil (pour sécuriser ton compte).",
        ],
      ),
      section("Tes régimes et allergies", [
        "Un régime (par exemple halal ou casher) ou une allergie peut révéler des informations sur ta santé ou tes convictions. Ces choix sont facultatifs : tu les coches seulement si tu le veux, en acceptant ainsi qu'on les utilise à une seule fin, filtrer les recettes qu'on te propose. Ils ne sont jamais visibles des autres utilisateurs, et tu peux les retirer à tout moment dans les réglages.",
      ]),
      section(
        "Ce qu'on ne collecte pas",
        [],
        [
          "Ni ta localisation, ni tes contacts, ni ton micro.",
          "Les métadonnées des photos, dont le lieu de prise de vue, sont retirées avant l'envoi.",
          "Pas de publicité, pas de traceur publicitaire, pas d'outil de mesure d'audience, et aucune donnée revendue.",
        ],
      ),
      section(
        "Pourquoi, et sur quelle base",
        [],
        [
          "Les régimes et allergies : ton consentement explicite, donné en les cochant et retiré en les décochant.",
          "Faire fonctionner le service (ton compte, tes recettes, le fil, les courses, les notifications que tu as choisies) : c'est l'exécution des conditions d'utilisation que tu acceptes à l'inscription.",
          "Sécuriser le service et le modérer (sessions, limitation des abus, signalements, blocages) : notre intérêt légitime à garder un espace sûr.",
          "Les notifications push : ton accord, donné dans le téléphone et modifiable à tout moment dans les réglages.",
          "Les emails : uniquement ceux du service (lien de mot de passe oublié), jamais de prospection.",
        ],
      ),
      section(
        "Qui voit tes données",
        [
          "Tes recettes, tampons et commentaires sont visibles selon la visibilité que tu choisis : tout le monde, tes abonnés, ou toi seul. Avec un compte privé, seuls les abonnés que tu acceptes voient ton contenu. Ton nom, ton @pseudo et ta photo sont visibles des autres utilisateurs.",
          "Côté technique, quelques prestataires traitent des données pour notre compte, et seulement pour ça :",
        ],
        [
          `Hébergement de l'app et de la base de données : ${host}.`,
          "Envoi des emails du service : Resend (États-Unis).",
          "Notifications push : Expo (États-Unis) et Firebase Cloud Messaging de Google.",
          "Connexion avec Google, si tu la choisis : Google.",
        ],
      ),
      section("Transferts hors de l'Union européenne", [
        "Resend, Expo et Google peuvent traiter des données aux États-Unis. Ces transferts sont encadrés par le cadre de protection des données UE–États-Unis ou par les clauses contractuelles types de la Commission européenne.",
      ]),
      section(
        "Combien de temps",
        [],
        [
          "Tant que ton compte existe.",
          "Quand tu supprimes ton compte, tout est effacé tout de suite : profil, recettes (elles ne sont pas anonymisées), photos, tampons, commentaires, carnets, courses, abonnements et notifications. Les copies de sauvegarde disparaissent sous 30 jours au plus.",
          "Les sessions de connexion expirent après 60 jours sans utilisation.",
          "Sur ton téléphone, l'app garde une copie de ton compte et de tes recettes enregistrées pour marcher sans réseau ; elle est effacée quand tu te déconnectes.",
        ],
      ),
      section("Tes droits", [
        `Tu peux accéder à tes données, les corriger, les effacer, en demander une copie, t'opposer à un traitement ou en demander la limitation. Une bonne partie se fait directement dans l'app (profil, réglages, suppression du compte). Pour le reste, écris à ${contact} : réponse sous un mois au plus.`,
        "Si tu penses que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).",
      ]),
      section("Supprimer ton compte", [
        "Dans l'app : Profil → Réglages → Supprimer mon compte. Sans l'app : la page « Supprimer mon compte » du site explique comment faire.",
      ]),
      section("Âge minimum", [`${APP_NAME} est réservé aux personnes de 15 ans et plus. Si tu as moins de 15 ans, n'utilise pas l'app.`]),
      section("Sécurité", [
        "Connexions chiffrées (HTTPS), mots de passe hachés, session gardée dans le trousseau sécurisé du téléphone, accès à la base limité.",
      ]),
      section("Changements", [
        "Si cette politique change de façon importante, on te prévient dans l'app avant que ça s'applique. La date de mise à jour est en haut de la page.",
      ]),
    ],
  };
}

function terms({ publisher, contact, host }: LegalInfo): LegalDocument {
  return {
    doc: "conditions",
    title: "Conditions d'utilisation",
    updatedAt: LEGAL_UPDATED_AT,
    intro: `En créant un compte ${APP_NAME}, tu acceptes ces conditions. Elles sont courtes : lis-les.`,
    sections: [
      section("Le service", [
        `${APP_NAME} sert à garder tes recettes, à les cuisiner et à les partager avec tes proches. Il est gratuit et sans publicité. Il est édité par ${publisher} (contact : ${contact}) et hébergé par ${host}.`,
      ]),
      section("Ton compte", [
        "Il faut avoir 15 ans ou plus. Tu donnes des informations exactes, tu gardes ton mot de passe pour toi, et tu es responsable de ce qui est fait avec ton compte. Un seul compte par personne, pas de compte qui se fait passer pour quelqu'un d'autre.",
      ]),
      section("Ce que tu publies", [
        "Tu restes l'auteur de tes recettes, photos et commentaires. Tu nous autorises seulement à les stocker et à les afficher aux personnes que tu as choisies (tout le monde, tes abonnés ou toi seul), le temps qu'ils sont en ligne. Tu peux les modifier ou les supprimer quand tu veux.",
        "Ne publie que ce que tu as le droit de partager : pas de photo ni de texte copiés sans autorisation. Une recette d'un livre se raconte avec tes mots et en citant sa source.",
      ]),
      section(
        "Ce qui est interdit",
        [],
        [
          "Le harcèlement, les insultes, la haine ou la discrimination.",
          "Les contenus violents, sexuels, dangereux ou illégaux.",
          "Le spam, la publicité non sollicitée, les faux comptes.",
          "Toute tentative de contourner la sécurité du service ou de récupérer en masse les données des autres.",
        ],
      ),
      section("Signalements et modération", [
        `Tout contenu ou compte peut être signalé depuis l'app. Un contenu signalé par ${AUTO_HIDE_REPORT_THRESHOLD} comptes différents est masqué le temps qu'on l'examine. On peut retirer un contenu qui enfreint ces règles et suspendre ou fermer un compte en cas d'abus. L'identité de la personne qui signale n'est jamais révélée. Tu peux aussi bloquer quelqu'un : vous ne voyez plus rien l'un de l'autre.`,
      ]),
      section("Les recettes", [
        "Les recettes sont partagées par les utilisateurs et ne sont pas vérifiées. Vérifie les allergènes, les cuissons et les quantités : les filtres de régimes et d'allergies aident, mais ne remplacent pas ta vigilance.",
      ]),
      section("Disponibilité", [
        "On fait de notre mieux pour que l'app marche bien, sans pouvoir garantir qu'elle soit toujours disponible ni sans erreur. Garde une copie de ce qui compte vraiment pour toi.",
      ]),
      section("Quitter le service", [
        "Tu peux supprimer ton compte à tout moment (Profil → Réglages → Supprimer mon compte) : tout ce que tu as publié est effacé. Le traitement de tes données est décrit dans la politique de confidentialité.",
      ]),
      section("Changements et droit applicable", [
        "Si ces conditions changent de façon importante, on te prévient dans l'app avant que ça s'applique. Elles sont soumises au droit français ; en cas de désaccord, écris-nous d'abord, on cherchera une solution à l'amiable.",
      ]),
    ],
  };
}

export function legalDocument(doc: LegalDoc, info: LegalInfo): LegalDocument {
  return doc === "confidentialite" ? privacy(info) : terms(info);
}
