import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { type Href, router } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

import { useUserKey } from "@/features/profile/queries";
import { api } from "@/lib/api";
import { shouldExplainNotifications } from "@/lib/notifications";

import { notificationKeys, notificationsQuery, refreshNotifications, useUnreadCount } from "./queries";
import { notificationHref, parsePushData } from "./targets";

/** Réponses déjà traitées (par identifiant de notification) : un remontage ne rouvre pas le même écran. */
const handled = new Set<string>();

export type PushOpen = { href: Href | null; notificationId: string | null };

/**
 * Ce que fait le toucher d'une notification push : l'écran à ouvrir et la notification à marquer comme lue.
 * null pour ce qui ne vient pas de l'API (minuteur du mode cuisine), une action autre que le toucher, ou une
 * réponse déjà traitée.
 */
export function readPushResponse(response: Notifications.NotificationResponse): PushOpen | null {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const key = response.notification.request.identifier;
  if (handled.has(key)) return null;
  handled.add(key);
  const data = parsePushData(response.notification.request.content.data);
  if (!data) return null;
  return { href: notificationHref(data), notificationId: data.notificationId };
}

/** Pour les tests : oublie les réponses déjà traitées. */
export function resetHandledPushes() {
  handled.clear();
}

/**
 * Notifications push, une fois dans l'app (session et onboarding faits) :
 * - toucher une notification ouvre le bon écran, app fermée (démarrage à froid : dernière réponse du système)
 *   comme en arrière-plan (écouteur), et la marque comme lue ;
 * - un push reçu app ouverte n'est pas affiché (pas de gestionnaire : l'app reste sobre) mais met à jour la
 *   pastille et la liste, comme le retour de l'app au premier plan.
 */
export function usePushNotifications(enabled: boolean) {
  const queryClient = useQueryClient();
  const userId = useUserKey();

  useEffect(() => {
    if (!enabled || userId === null) return;
    const refresh = () => void refreshNotifications(queryClient, userId);
    const appState = AppState.addEventListener("change", (state) => state === "active" && refresh());
    if (Platform.OS === "web") return () => appState.remove();

    const open = (response: Notifications.NotificationResponse) => {
      const target = readPushResponse(response);
      if (!target) return;
      Notifications.clearLastNotificationResponse();
      if (target.notificationId) {
        void api
          .markNotificationsRead([target.notificationId])
          .catch(() => undefined)
          .finally(refresh);
      }
      if (target.href) router.push(target.href);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const responses = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(refresh);
    return () => {
      appState.remove();
      responses.remove();
      received.remove();
    };
  }, [enabled, userId, queryClient]);
}

/** Une seule présentation par lancement de l'app, même si l'écran d'explication est fermé d'un geste. */
let stampPromptShown = false;

export function resetStampPrompt() {
  stampPromptShown = false;
}

/**
 * Au premier tampon reçu (docs/SPEC.md P1, étape 5) : quand une notification « a tamponné ta recette » non lue
 * arrive, on présente l'écran d'explication puis la demande de permission, une seule fois (comme au premier
 * minuteur). Seulement sur les onglets (`active`), pour ne pas couper une saisie ou le mode cuisine.
 */
export function useFirstStampPrompt(active: boolean) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const unread = useUnreadCount(active);
  const count = unread.data?.count ?? 0;
  const checking = useRef(false);

  useEffect(() => {
    if (!active || count === 0 || stampPromptShown || checking.current || userId === null) return;
    checking.current = true;
    void (async () => {
      try {
        if (!(await shouldExplainNotifications())) return;
        const data = await queryClient.ensureInfiniteQueryData(notificationsQuery(userId));
        const stamped = data.pages[0]?.items.some((n) => n.type === "stamp" && !n.read);
        if (!stamped || stampPromptShown) return;
        stampPromptShown = true;
        router.push({ pathname: "/notifications-permission", params: { reason: "stamp" } });
      } catch {
        // Hors ligne : on réessaiera au prochain changement de la pastille.
      } finally {
        checking.current = false;
      }
    })();
  }, [active, count, userId, queryClient]);
}

export { notificationKeys };
