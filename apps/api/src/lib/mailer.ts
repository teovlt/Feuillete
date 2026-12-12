import { type FastifyBaseLogger } from "fastify";

export type Mail = { to: string; subject: string; text: string };

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

/** Sans service d'envoi configuré : le message est écrit dans les journaux (développement). */
export function logMailer(log: Pick<FastifyBaseLogger, "info">): Mailer {
  return {
    async send(mail) {
      log.info({ to: mail.to, subject: mail.subject, text: mail.text }, "email (non envoyé, aucun service configuré)");
    },
  };
}

/** Envoi via l'API HTTP de Resend, sans dépendance. */
export function resendMailer(apiKey: string, from: string): Mailer {
  return {
    async send(mail) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text }),
      });
      if (!res.ok) throw new Error(`Envoi d'email refusé (${res.status})`);
    },
  };
}

/** Boîte d'envoi en mémoire pour les tests. */
export function memoryMailer(): Mailer & { outbox: Mail[] } {
  const outbox: Mail[] = [];
  return {
    outbox,
    async send(mail) {
      outbox.push(mail);
    },
  };
}
