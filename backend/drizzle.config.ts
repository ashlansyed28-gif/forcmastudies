import { defineConfig } from "drizzle-kit";

const dbUrl = (process.env.DATABASE_URL ?? "").trim().replace(/^(['"])(.*)\1$/, "$2").trim();

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: dbUrl,
  },
});
