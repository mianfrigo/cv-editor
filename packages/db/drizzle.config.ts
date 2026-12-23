import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  // Supabase owns the auth and storage schemas; only manage ours.
  schemaFilter: ["public"],
});
