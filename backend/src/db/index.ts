import fs from "node:fs";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";

type DbInstance = ReturnType<typeof drizzlePg<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __skillprepDb?: DbInstance;
  __skillprepPool?: Pool;
  __skillprepPglite?: PGlite;
};

function getDbInstance(): DbInstance {
  if (globalForDb.__skillprepDb) {
    return globalForDb.__skillprepDb;
  }

  const dbUrl = process.env.DATABASE_URL;
  const isPostgresUrl = Boolean(dbUrl && /^postgres(ql)?:\/\//i.test(dbUrl));

  let instance: DbInstance;
  if (isPostgresUrl && dbUrl) {
    const useSsl = dbUrl.includes("supabase") || process.env.DATABASE_SSL === "true";
    const pool =
      globalForDb.__skillprepPool ??
      new Pool({
        connectionString: dbUrl,
        max: 10,
        ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      });
    globalForDb.__skillprepPool = pool;
    instance = drizzlePg(pool, { schema });
  } else {
    const dataDir = path.resolve(
      process.cwd(),
      process.env.PGLITE_DATA_DIR || "./data/skillprep-pg"
    );
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const client = globalForDb.__skillprepPglite ?? new PGlite(dataDir);
    globalForDb.__skillprepPglite = client;
    instance = drizzlePglite(client, { schema }) as unknown as DbInstance;
  }

  globalForDb.__skillprepDb = instance;
  return instance;
}

export const db: DbInstance = new Proxy({} as DbInstance, {
  get(_target, prop) {
    const instance = getDbInstance();
    const val = Reflect.get(instance as object, prop, instance);
    return typeof val === "function" ? val.bind(instance) : val;
  },
});

export * from "./schema";
