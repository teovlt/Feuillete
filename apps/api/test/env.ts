/** Configuration des tests : base Postgres dédiée (docker compose en local, service en CI). */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://feuillete:feuillete@localhost:5433/feuillete_test";

export const testEnvSource = {
  NODE_ENV: "test",
  DATABASE_URL: TEST_DATABASE_URL,
  BETTER_AUTH_URL: "http://localhost:4000",
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-42",
  CORS_ORIGINS: "http://localhost:8081",
  LOG_LEVEL: process.env.TEST_LOG_LEVEL ?? "silent",
} satisfies NodeJS.ProcessEnv;
