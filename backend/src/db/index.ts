import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __skillprepDb?: DbInstance;
  __skillprepPool?: Pool;
};

function normalizeDatabaseUrl(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!/^postgres(ql)?:\/\//i.test(trimmed)) {
    throw new Error(
      "DATABASE_URL must be a valid PostgreSQL connection string (postgres:// or postgresql://)."
    );
  }
  return trimmed;
}

function getDbInstance(): DbInstance {
  if (globalForDb.__skillprepDb) {
    return globalForDb.__skillprepDb;
  }

  const dbUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
  const useSsl = dbUrl.includes("supabase") || process.env.DATABASE_SSL === "true";
  const pool =
    globalForDb.__skillprepPool ??
    new Pool({
      connectionString: dbUrl,
      max: 5,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });
  globalForDb.__skillprepPool = pool;

  const instance = drizzle(pool, { schema });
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
