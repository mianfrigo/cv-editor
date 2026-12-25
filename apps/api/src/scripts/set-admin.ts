// `pnpm admin:set <email>`: the only way to make an admin. There is no HTTP route for it.
import { pathToFileURL } from "node:url";
import { db, profiles } from "@cv/db";
import { sql } from "drizzle-orm";

export async function setAdmin(
  email: string,
): Promise<"ok" | "unknown email" | "email not confirmed" | "another admin"> {
  const { rows } = await db.execute<{ id: string; confirmed: boolean }>(
    sql`select id, email_confirmed_at is not null as confirmed
        from auth.users where lower(email) = lower(${email})`,
  );
  const userId = rows[0]?.id;
  if (!userId) return "unknown email";
  // Anyone can sign up with an address they do not own; only its owner can confirm it.
  if (!rows[0]?.confirmed) return "email not confirmed";
  try {
    await db
      .insert(profiles)
      .values({ userId, role: "admin" })
      .onConflictDoUpdate({ target: profiles.userId, set: { role: "admin" } });
  } catch (e) {
    // The unique index that allows one admin.
    if ((e as { cause?: { code?: string } }).cause?.code === "23505") return "another admin";
    throw e;
  }
  return "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const email = process.argv[2];
  const result = email ? await setAdmin(email) : "usage: pnpm admin:set <email>";
  console.log(result === "ok" ? `${email} is now the admin` : result);
  process.exitCode = result === "ok" ? 0 : 1;
  await db.$client.end();
}
