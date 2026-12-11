import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";

import { createDb } from "../src/db/client";
import { TEST_DATABASE_URL } from "./env";

export const testDb = createDb(TEST_DATABASE_URL, { max: 2 });

beforeEach(async () => {
  // Repart d'une base vide avant chaque test (les migrations restent appliquées).
  await testDb.db.execute(sql`
    do $$ declare r record; begin
      for r in select tablename from pg_tables where schemaname = 'public' loop
        execute 'truncate table ' || quote_ident(r.tablename) || ' restart identity cascade';
      end loop;
    end $$;
  `);
});

afterAll(async () => {
  await testDb.client.end({ timeout: 5 });
});
