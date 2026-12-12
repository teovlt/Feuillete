import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";

type Doc = "cgu" | "confidentialite";

/**
 * Résumés provisoires, tirés de docs/SPEC.md (§3, §4, §8 et §9). Les textes complets, relus, remplacent ces
 * résumés avant la publication (phase 8 : fiche Play Store et confidentialité).
 */
const DOCS: Record<Doc, { title: string; sections: { heading: string; body: string }[] }> = {
  cgu: {
    title: "Conditions d'utilisation",
    sections: [
      {
        heading: "Ton carnet",
        body: "Feuilleté sert à garder tes recettes, à les cuisiner et à les partager avec tes proches. Le service est gratuit et sans publicité intrusive.",
      },
      {
        heading: "Ce que tu publies",
        body: "Tu restes l'auteur de tes recettes, photos et commentaires. Tu choisis qui les voit : tout le monde, tes abonnés, ou seulement toi. Ne publie que ce que tu as le droit de partager.",
      },
      {
        heading: "Respect",
        body: "Pas de spam, de contenu choquant ni de harcèlement. Tout contenu peut être signalé ; il est masqué automatiquement après trois signalements de comptes différents, le temps qu'on regarde. L'identité de la personne qui signale n'est jamais révélée.",
      },
      {
        heading: "Ton compte",
        body: "Tu peux supprimer ton compte à tout moment depuis les réglages ou depuis le site. Tes données sont alors effacées sous 30 jours au plus, recettes publiées comprises.",
      },
    ],
  },
  confidentialite: {
    title: "Confidentialité",
    sections: [
      {
        heading: "Ce qu'on collecte",
        body: "Ton email, ton nom affiché, ton @pseudo, ta photo de profil, ce que tu publies (recettes, photos, commentaires, tampons), tes préférences (régimes, envies) et le jeton qui permet de t'envoyer des notifications.",
      },
      {
        heading: "Ce qu'on ne collecte pas",
        body: "Ni ta localisation précise, ni tes contacts. Pas de publicité ciblée, et tes données ne sont jamais revendues.",
      },
      {
        heading: "Tes photos",
        body: "Les métadonnées des photos, dont le lieu de prise de vue, sont retirées avant l'envoi.",
      },
      {
        heading: "Tes droits",
        body: "Tu peux modifier ton profil et tes préférences dans l'app, et supprimer ton compte et toutes tes données à tout moment.",
      },
    ],
  },
};

export default function LegalDoc() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const content = DOCS[(doc as Doc) in DOCS ? (doc as Doc) : "cgu"];
  return (
    <Screen header={<TopBar title={content.title} onLeft={() => (router.canGoBack() ? router.back() : router.replace("/"))} />}>
      <Text variant="note">version provisoire</Text>
      <Text tone="soft" variant="bodySmall">
        Résumé en clair de nos engagements. Le texte complet sera publié avant la sortie de l&apos;app.
      </Text>
      {content.sections.map((s) => (
        <View key={s.heading} className="gap-1.5">
          <Text variant="subtitle" accessibilityRole="header">
            {s.heading}
          </Text>
          <Text>{s.body}</Text>
        </View>
      ))}
    </Screen>
  );
}
