import { useQuery } from "@tanstack/react-query";
import { Text, View } from "react-native";

import { api } from "@/lib/api";
import { API_URL } from "@/lib/config";

/** Indique si l'app joint l'API et sa base de données (utile en dev et pour le support). */
export function ApiStatus() {
  const { data, isPending, isError } = useQuery({ queryKey: ["health"], queryFn: api.health, retry: 1 });
  const state = isPending ? "pending" : isError ? "down" : data.db === "up" ? "up" : "degraded";
  const label = {
    pending: "Connexion au serveur…",
    up: `Serveur joint · base OK · v${data?.version ?? ""}`,
    degraded: "Serveur joint, base indisponible",
    down: "Serveur injoignable",
  }[state];
  const dot = { pending: "bg-mie-dark", up: "bg-basil", degraded: "bg-mie-dark", down: "bg-tomato" }[state];

  return (
    <View accessibilityRole="summary" accessibilityLabel={label} className="flex-row items-center gap-2">
      <View className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      <View className="flex-1">
        <Text testID="api-status" className="font-medium text-[13px] text-ink">
          {label}
        </Text>
        <Text className="font-body text-[11px] text-ink-soft">{API_URL}</Text>
      </View>
    </View>
  );
}
