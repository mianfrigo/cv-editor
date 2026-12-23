import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { db } from "./index.ts";

// Refuse anything that is not a local database: the shim would shadow Supabase's auth schema.
const host = new URL(process.env.DATABASE_URL ?? "postgres://x@invalid/").hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error(`db:local-shim is for a local database, not ${host}`);
}
await db.$client.query(
  readFileSync(fileURLToPath(new URL("../local-auth.sql", import.meta.url)), "utf8"),
);
await db.$client.end();
console.log("local auth stand-ins created");
