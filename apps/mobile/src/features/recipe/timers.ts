import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";

import { type CountdownStatus } from "@/components/StepRow";
import { cancelTimerNotification, scheduleTimerNotification } from "@/lib/notifications";

export type CookingTimer = {
  stepId: string;
  /** « Étape 3 » : affiché dans la liste des minuteurs et dans la notification. */
  label: string;
  total: number;
  remaining: number;
  status: Exclude<CountdownStatus, "idle">;
  /** Heure de fin (ms) quand il tourne : le décompte se cale sur l'horloge, sans dérive si l'app ralentit. */
  endAt: number;
};

type Options = {
  recipeTitle: string;
  /** À chaque lancement (le premier déclenche l'écran d'explication des notifications). */
  onStart?: () => void;
  /** Quand un minuteur arrive à zéro, app ouverte. */
  onDone?: (timer: CookingTimer) => void;
  /** Réglage « Minuteurs » (Réglages › Notifications) : coupé, aucune notification de fin n'est programmée. */
  notify?: boolean;
};

const secondsLeft = (endAt: number, now: number) => Math.max(0, Math.ceil((endAt - now) / 1000));

/**
 * Les minuteurs du mode cuisine, un par étape, plusieurs à la fois : ils continuent quand on change d'étape.
 * Chaque minuteur qui tourne a sa notification de fin programmée auprès du système (pour l'app en arrière-plan) ;
 * elle est annulée à la pause, à la remise à zéro et à la sortie du mode cuisine.
 */
export function useCookingTimers({ recipeTitle, onStart, onDone, notify = true }: Options) {
  const [timers, setTimers] = useState<Record<string, CookingTimer>>({});
  // Notification programmée par minuteur. Le jeton écarte une programmation arrivée après une annulation.
  const scheduled = useRef(new Map<string, { token: object; id: string | null }>());
  const announced = useRef(new Set<string>());
  const callbacks = useRef({ onStart, onDone });
  useEffect(() => {
    callbacks.current = { onStart, onDone };
  }, [onStart, onDone]);

  const unschedule = useCallback((stepId: string) => {
    const entry = scheduled.current.get(stepId);
    scheduled.current.delete(stepId);
    if (entry) void cancelTimerNotification(entry.id);
  }, []);

  const schedule = useCallback(
    (timer: Pick<CookingTimer, "stepId" | "label">, seconds: number) => {
      unschedule(timer.stepId);
      if (!notify) return;
      const token = {};
      scheduled.current.set(timer.stepId, { token, id: null });
      void scheduleTimerNotification({
        seconds,
        title: "C'est prêt !",
        body: `${recipeTitle} · ${timer.label} : ton minuteur est fini.`,
      }).then((id) => {
        const entry = scheduled.current.get(timer.stepId);
        if (entry?.token === token) entry.id = id;
        else void cancelTimerNotification(id);
      });
    },
    [recipeTitle, unschedule, notify],
  );

  // Le décompte : seulement tant qu'un minuteur tourne.
  const anyRunning = Object.values(timers).some((t) => t.status === "running");
  useEffect(() => {
    if (!anyRunning) return;
    const tick = () => {
      const now = Date.now();
      setTimers((prev) => {
        let changed = false;
        const next: Record<string, CookingTimer> = { ...prev };
        for (const t of Object.values(prev)) {
          if (t.status !== "running") continue;
          const left = secondsLeft(t.endAt, now);
          if (left === t.remaining && left > 0) continue;
          changed = true;
          next[t.stepId] = { ...t, remaining: left, status: left === 0 ? "done" : "running" };
        }
        return changed ? next : prev;
      });
    };
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [anyRunning]);

  // « C'est prêt » ne sonne qu'une fois par lancement.
  useEffect(() => {
    for (const t of Object.values(timers)) {
      if (t.status !== "done" || announced.current.has(t.stepId)) continue;
      announced.current.add(t.stepId);
      scheduled.current.delete(t.stepId);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      callbacks.current.onDone?.(t);
    }
  }, [timers]);

  const run = useCallback(
    (stepId: string, label: string, seconds: number, total: number) => {
      announced.current.delete(stepId);
      setTimers((prev) => ({
        ...prev,
        [stepId]: { stepId, label, total, remaining: seconds, status: "running", endAt: Date.now() + seconds * 1000 },
      }));
      schedule({ stepId, label }, seconds);
    },
    [schedule],
  );

  const start = useCallback(
    (stepId: string, seconds: number, label: string) => {
      run(stepId, label, seconds, seconds);
      callbacks.current.onStart?.();
    },
    [run],
  );

  const pause = useCallback(
    (stepId: string) => {
      const t = timers[stepId];
      if (t?.status !== "running") return;
      unschedule(stepId);
      setTimers((prev) => ({ ...prev, [stepId]: { ...t, status: "paused", remaining: secondsLeft(t.endAt, Date.now()) } }));
    },
    [timers, unschedule],
  );

  const resume = useCallback(
    (stepId: string) => {
      const t = timers[stepId];
      if (t?.status === "paused") run(stepId, t.label, t.remaining, t.total);
    },
    [timers, run],
  );

  /** +1 min : prolonge un minuteur qui tourne ou en pause ; relance une minute un minuteur fini. */
  const addMinute = useCallback(
    (stepId: string) => {
      const t = timers[stepId];
      if (!t) return;
      if (t.status === "paused") {
        setTimers((prev) => ({ ...prev, [stepId]: { ...t, remaining: t.remaining + 60 } }));
        return;
      }
      const left = t.status === "done" ? 0 : secondsLeft(t.endAt, Date.now());
      run(stepId, t.label, left + 60, t.total);
    },
    [timers, run],
  );

  const reset = useCallback(
    (stepId: string) => {
      unschedule(stepId);
      setTimers((prev) => {
        const next = { ...prev };
        delete next[stepId];
        return next;
      });
    },
    [unschedule],
  );

  /** Après l'écran d'explication : programme les notifications des minuteurs lancés avant la permission. */
  const rescheduleRunning = useCallback(() => {
    const now = Date.now();
    for (const t of Object.values(timers)) {
      if (t.status === "running") schedule(t, secondsLeft(t.endAt, now));
    }
  }, [timers, schedule]);

  /** Sortie du mode cuisine : plus aucune notification ne doit partir. */
  const cancelAll = useCallback(() => {
    for (const stepId of [...scheduled.current.keys()]) unschedule(stepId);
    setTimers({});
  }, [unschedule]);

  useEffect(() => {
    const map = scheduled.current;
    return () => {
      for (const entry of map.values()) void cancelTimerNotification(entry.id);
      map.clear();
    };
  }, []);

  return { timers, start, pause, resume, addMinute, reset, rescheduleRunning, cancelAll };
}

export type CookingTimers = ReturnType<typeof useCookingTimers>;
