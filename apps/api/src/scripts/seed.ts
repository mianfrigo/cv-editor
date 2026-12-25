// Local development only: adds a sample CV to an existing account, and on a local database makes
// that account the admin.
// Create the account first (Supabase > Authentication > Users > Add user, or an invitation), then run
// `pnpm db:seed` with SEED_EMAIL set.
// On a local Postgres (Supabase Auth stays hosted) also set SEED_USER_ID, the account's UID from
// Supabase > Authentication > Users: it is copied into the local auth.users stand-in, because cvs.user_id
// references that table. Safe to run more than once.
import { cvs, db } from "@cv/db";
import { sampleDoc } from "@cv/schema";
import { eq, sql } from "drizzle-orm";
import { setAdmin } from "./set-admin.ts";

if (process.env.NODE_ENV === "production") throw new Error("seed is for local development only");

const email = process.env.SEED_EMAIL;
if (!email) throw new Error("set SEED_EMAIL in .env to the email of an existing account");

const userId = process.env.SEED_USER_ID;
if (userId) {
  const host = new URL(process.env.DATABASE_URL ?? "postgres://x@invalid/").hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error(
      "SEED_USER_ID only applies to a local database: Supabase already has the account",
    );
  }
  await db.execute(
    // A corrected SEED_EMAIL replaces the one copied before.
    sql`insert into auth.users (id, email) values (${userId}, ${email})
        on conflict (id) do update set email = excluded.email`,
  );
}

const { rows } = await db.execute<{ id: string }>(
  sql`select id from auth.users where lower(email) = lower(${email})`,
);
const owner = rows[0];
if (!owner) throw new Error(`no account for ${email} yet: add it in Supabase first`);

const [hasCv] = await db.select({ id: cvs.id }).from(cvs).where(eq(cvs.userId, owner.id)).limit(1);
if (hasCv) {
  console.log("account already has a CV");
} else {
  await db.insert(cvs).values({ userId: owner.id, title: "Sample CV", doc: sampleDoc() });
  console.log("created sample CV");
}

// SEED_USER_ID means a local database: give it an admin to try the Users page with.
if (userId) {
  const result = await setAdmin(email);
  console.log(result === "ok" ? `${email} is the admin` : `not made admin: ${result}`);
}

await db.$client.end();
