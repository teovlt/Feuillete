import { LEGAL_DOCS, type LegalDoc } from "@feuillete/shared";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { intlLocale } from "@/lib/i18n";

/**
 * Confidentialité et conditions d'utilisation : le texte servi par l'API, le même que les pages web publiques
 * (liens de la fiche Google Play). Lisible avant l'inscription.
 */
export default function LegalDocScreen() {
  const params = useLocalSearchParams<{ doc: string }>();
  const doc: LegalDoc = (LEGAL_DOCS as readonly string[]).includes(params.doc) ? (params.doc as LegalDoc) : "conditions";
  const query = useQuery({ queryKey: ["legal", doc], queryFn: () => api.legal(doc), staleTime: 60 * 60_000 });
  const d = query.data;
  const title = d?.title ?? (doc === "confidentialite" ? "Politique de confidentialité" : "Conditions d'utilisation");

  return (
    <Screen header={<TopBar title={title} onLeft={() => (router.canGoBack() ? router.back() : router.replace("/"))} />}>
      {d ? (
        <>
          <Text variant="note">
            mise à jour le{" "}
            {new Date(`${d.updatedAt}T12:00:00Z`).toLocaleDateString(intlLocale, { day: "numeric", month: "long", year: "numeric" })}
          </Text>
          <Text>{d.intro}</Text>
          {d.sections.map((s) => (
            <View key={s.heading} className="gap-1.5">
              <Text variant="subtitle" accessibilityRole="header">
                {s.heading}
              </Text>
              {s.paragraphs.map((p) => (
                <Text key={p}>{p}</Text>
              ))}
              {s.items.map((i) => (
                <Text key={i}>• {i}</Text>
              ))}
            </View>
          ))}
        </>
      ) : query.isError ? (
        <EmptyState
          kind="offline"
          title="Impossible d'afficher ce texte"
          note="vérifie ta connexion"
          actionLabel="Réessayer"
          onAction={() => void query.refetch()}
        />
      ) : (
        <SkeletonGroup>
          <View className="gap-3">
            <Skeleton width="40%" height={14} />
            <Skeleton height={14} />
            <Skeleton height={14} />
            <Skeleton width="70%" height={14} />
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}
