import { describe, expect, it } from "vitest";

import { loadEnv } from "../src/env";
import { testEnvSource } from "./env";

describe("configuration", () => {
  it("refuse un secret d'authentification trop court", () => {
    expect(() => loadEnv({ ...testEnvSource, BETTER_AUTH_SECRET: "court" })).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("découpe la liste des origines CORS", () => {
    expect(loadEnv({ ...testEnvSource, CORS_ORIGINS: "http://a.test, http://b.test" }).CORS_ORIGINS).toEqual([
      "http://a.test",
      "http://b.test",
    ]);
  });
});
