import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { api } from "./api";

/** Mémorise qu'on a déjà présenté l'écran d'explication : on ne le remontre pas à chaque minuteur. */
const ASKED_KEY = "feuillete.notifications.asked";

export type PermissionState = "granted" | "denied" | "undetermined";

export async function notificationPermission(): Promise<PermissionState> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (granted) return "granted";
  return canAskAgain ? "undetermined" : "denied";
}

/**
 * Faut-il présenter l'écran d'explication ? Oui tant que la permission n'est ni accordée ni refusée
 * pour de bon, et qu'on ne l'a pas déjà présenté (docs/SPEC.md P1 : au premier minuteur ou au premier tampon).
 */
export async function shouldExplainNotifications(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  if ((await SecureStore.getItemAsync(ASKED_KEY)) === "1") return false;
  return (await notificationPermission()) === "undetermined";
}

export async function markNotificationsExplained(): Promise<void> {
  await SecureStore.setItemAsync(ASKED_KEY, "1");
}

/** Canaux Android : le serveur envoie les notifications sociales sur « social », le mode cuisine utilise « timers ». */
async function ensureChannels() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("social", {
    name: "Tampons, abonnés et commentaires",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync("timers", {
    name: "Minuteurs du mode cuisine",
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/**
 * Demande la permission (après l'écran d'explication), puis envoie le jeton de l'appareil à l'API.
 * Sans identifiant de projet EAS (dev local), le jeton push n'existe pas : on garde juste la permission.
 */
export async function requestNotifications(): Promise<PermissionState> {
  await markNotificationsExplained();
  await ensureChannels();
  const { granted, canAskAgain } = await Notifications.requestPermissionsAsync();
  if (!granted) return canAskAgain ? "undetermined" : "denied";

  await registerPushToken();
  return "granted";
}

/**
 * Envoie le jeton push de l'appareil à l'API, si la permission est accordée. Appelé après la demande et à
 * chaque ouverture de session : un échec réseau se rattrape au lancement suivant.
 * Sans identifiant de projet EAS (dev local), le jeton push n'existe pas : on ne fait rien.
 */
export async function registerPushToken(): Promise<void> {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!projectId) return;
  try {
    if ((await notificationPermission()) !== "granted") return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.registerPushToken({ token: data, platform: Platform.OS });
  } catch {
    // Pas de réseau ou service push indisponible : on réessaiera au prochain lancement.
  }
}

/**
 * Notification locale de fin de minuteur (mode cuisine), programmée auprès du système : elle arrive même app
 * en arrière-plan ou fermée. Aucun gestionnaire de notifications n'est défini dans l'app : app ouverte, elle ne
 * s'affiche pas, et c'est l'écran du mode cuisine qui prévient (vibration et « C'est prêt ! »).
 * Sans permission (ou sur le web), on ne programme rien et on renvoie null.
 */
export async function scheduleTimerNotification({
  seconds,
  title,
  body,
}: {
  seconds: number;
  title: string;
  body: string;
}): Promise<string | null> {
  if (Platform.OS === "web" || seconds < 1) return null;
  try {
    if ((await notificationPermission()) !== "granted") return null;
    await ensureChannels();
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, data: { kind: "timer" } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(seconds), channelId: "timers" },
    });
  } catch {
    return null;
  }
}

export async function cancelTimerNotification(id: string | null | undefined): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Déjà partie ou déjà annulée.
  }
}
