import { runMigrations } from "../src/db/migrate";
import { TEST_DATABASE_URL } from "./env";

export default async function setup() {
  await runMigrations(TEST_DATABASE_URL);
}
