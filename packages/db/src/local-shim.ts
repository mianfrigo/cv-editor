import { db } from "./index.ts";

// Refuse anything that is not a local database: the shim would shadow Supabase's auth schema.
const host = new URL(process.env.DATABASE_URL ?? "postgres://x@invalid/").hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error(`db:local-shim is for a local database, not ${host}`);
}
// Stand-ins for what Supabase provides, so the migrations and API tests run on a plain Postgres.
await db.$client.query(`
  DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  END $$;
  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE);
  ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();
  ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS email_confirmed_at timestamptz DEFAULT now();
  ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS invited_at timestamptz;
  -- As Supabase does, so a migration that forgets to revoke shows up in the tests.
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
`);
await db.$client.end();
console.log("local auth stand-ins created");
