import { defineConfig } from "drizzle-kit";

// Only used to generate SQL migrations from the schema. Migrations are applied
// with `wrangler d1 migrations apply`, never by drizzle-kit.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema.ts",
  out: "./migrations",
});
