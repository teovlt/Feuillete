import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Platform } from "react-native";

import { ListRow } from "@/components/Rows";
import { notificationPermission, type PermissionState } from "@/lib/notifications";

/**
 * Permission du téléphone, relue quand l'écran revient au premier plan (retour de l'écran d'explication ou des
 * réglages du système). null : web, ou pas encore lue.
 */
export function usePhonePermission(): PermissionState | null {
  const [state, setState] = useState<PermissionState | null>(null);
  const check = useCallback(() => {
    if (Platform.OS === "web") return;
    void notificationPermission()
      .then(setState)
      .catch(() => undefined);
  }, []);
  useFocusEffect(check);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => sub.remove();
  }, [check]);
  return state;
}

/**
 * En tête des réglages de notifications : les interrupteurs par type ne servent à rien si le téléphone bloque
 * Feuilleté. Pas encore demandé → l'écran d'explication puis la demande ; refusé pour de bon → les réglages du
 * système ; accordé → simple rappel.
 */
export function PhonePermissionRow() {
  const state = usePhonePermission();
  if (state === null) return null;
  if (state === "granted") return <ListRow icon="bell" label="Sur ce téléphone" value="Activées" />;
  if (state === "denied")
    return (
      <ListRow icon="bell" label="Coupées sur ce téléphone" value="Réglages du téléphone" onPress={() => void Linking.openSettings()} />
    );
  return (
    <ListRow
      icon="bell"
      label="Activer sur ce téléphone"
      onPress={() => router.push({ pathname: "/notifications-permission", params: { reason: "settings" } })}
    />
  );
}
