import { defineConfig } from "drizzle-kit";

const dbUrl = process.env.DATABASE_URL;
const isPostgresUrl = Boolean(dbUrl && /^postgres(ql)?:\/\//i.test(dbUrl));

export default defineConfig(
  isPostgresUrl
    ? {
        schema: "./src/db/schema/index.ts",
        out: "./drizzle",
        dialect: "postgresql",
        dbCredentials: {
          url: dbUrl!,
        },
      }
    : {
        schema: "./src/db/schema/index.ts",
        out: "./drizzle",
        dialect: "postgresql",
        driver: "pglite",
        dbCredentials: {
          url: process.env.PGLITE_DATA_DIR || "./data/skillprep-pg",
        },
      }
);
