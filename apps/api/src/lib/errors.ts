/** Erreur HTTP métier, renvoyée au client sous la forme { error: { code, message } }. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    /** Précisions facultatives (champ fautif…), renvoyées telles quelles dans `error.details`. */
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export type ErrorBody = { error: { code: string; message: string; details?: unknown } };
