import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type App } from "../src/app";
import { makeApp } from "./helpers";

describe("socle HTTP", () => {
  let app: App;
  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());

  it("GET /health répond ok avec la base", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "ok", db: "up" });
  });

  it("renvoie des erreurs au format { error: { code, message } }", async () => {
    const res = await app.inject({ method: "GET", url: "/nexiste-pas" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "NOT_FOUND", message: "Introuvable." } });
  });

  it("pose les en-têtes de sécurité (helmet)", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("n'autorise en CORS que les origines déclarées", async () => {
    const ok = await app.inject({
      method: "OPTIONS",
      url: "/health",
      headers: { origin: "http://localhost:8081", "access-control-request-method": "GET" },
    });
    expect(ok.headers["access-control-allow-origin"]).toBe("http://localhost:8081");
    const ko = await app.inject({
      method: "OPTIONS",
      url: "/health",
      headers: { origin: "https://evil.example", "access-control-request-method": "GET" },
    });
    expect(ko.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
