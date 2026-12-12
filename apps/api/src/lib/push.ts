import { type FastifyBaseLogger } from "fastify";

export type PushMessage = { to: string; title: string; body: string; data?: Record<string, unknown> };

export interface Pusher {
  send(messages: PushMessage[]): Promise<void>;
}

/** Service push d'Expo (relaie vers FCM pour Android). Les échecs sont journalisés, jamais bloquants. */
export function expoPusher(log: Pick<FastifyBaseLogger, "warn">, accessToken?: string): Pusher {
  return {
    async send(messages) {
      for (let i = 0; i < messages.length; i += 100) {
        const chunk = messages.slice(i, i + 100).map((m) => ({ ...m, sound: "default", channelId: "social" }));
        try {
          const res = await fetch("https://exp.host/--/api/v2/push/send", {
            signal: AbortSignal.timeout(3000),
            method: "POST",
            headers: {
              "content-type": "application/json",
              accept: "application/json",
              ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify(chunk),
          });
          if (!res.ok) log.warn({ status: res.status }, "push: envoi refusé par Expo");
        } catch (err) {
          log.warn({ err }, "push: service Expo injoignable");
        }
      }
    },
  };
}

export const noopPusher: Pusher = { async send() {} };

export function memoryPusher(): Pusher & { sent: PushMessage[] } {
  const sent: PushMessage[] = [];
  return {
    sent,
    async send(messages) {
      sent.push(...messages);
    },
  };
}
