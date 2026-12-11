/** Erreur HTTP métier, renvoyée au client sous la forme { error: { code, message } }. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export type ErrorBody = { error: { code: string; message: string; details?: unknown } };
