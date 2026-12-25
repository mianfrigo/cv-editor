import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { db } from "@cv/db";
import { sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { setAdmin } from "../scripts/set-admin.ts";
import { AccountsError, accounts } from "../services/accounts.ts";
import { app, hasDb, json, signUp, token } from "../test/testing.ts";

type User = Awaited<ReturnType<typeof signUp>>;
type Row = {
  id: string;
  email: string;
  role: string;
  suspended: boolean;
  joinedAt: string;
  cvCount: number;
};

/** Supabase is never called: the admin API is replaced by recorders. */
const calls: unknown[][] = [];
let broken = false;
const record =
  (name: string) =>
  async (...args: unknown[]) => {
    calls.push([name, ...args]);
    if (broken) throw new AccountsError("Supabase is down");
  };
Object.assign(accounts, {
  ban: record("ban"),
  remove: record("remove"),
  sendReset: record("sendReset"),
});

const routes = (id: string) =>
  [
    ["GET", "/api/admin/users"],
    ["POST", `/api/admin/users/${id}/suspend`],
    ["POST", `/api/admin/users/${id}/restore`],
    ["POST", `/api/admin/users/${id}/reset-password`],
    ["DELETE", `/api/admin/users/${id}`],
  ] as const;
const suspendedAt = async (id: string) =>
  (await db.execute(sql`select suspended_at from profiles where user_id = ${id}`)).rows[0]
    ?.suspended_at;

describe.skipIf(!hasDb)("admin", () => {
  let admin: User;
  let user: User;
  const post = (who: User, action: string) =>
    admin(`/api/admin/users/${who.id}/${action}`, { method: "POST" });

  beforeAll(async () => {
    admin = await signUp();
    user = await signUp();
    await admin("/api/me");
    await db.execute(sql`update profiles set role = 'user' where role = 'admin'`);
    await db.execute(sql`update profiles set role = 'admin' where user_id = ${admin.id}`);
  });
  beforeEach(() => {
    calls.length = 0;
    broken = false;
  });

  test("only the admin reaches admin routes", async () => {
    const claimsAdmin = await token(user.id, { role: "admin", user_role: "admin" });
    for (const [method, path] of routes(admin.id)) {
      expect((await user(path, { method })).status).toBe(403);
      expect((await app.request(path, { method })).status).toBe(401);
      const spoofed = await app.request(path, {
        method,
        headers: { authorization: `Bearer ${claimsAdmin}` },
      });
      // The role comes from the database, whatever the token claims.
      expect(spoofed.status).toBe(403);
    }
    expect(calls).toEqual([]);
  });

  test("suspend and restore", async () => {
    expect((await post(user, "suspend")).status).toBe(204);
    expect(await suspendedAt(user.id)).toBeTruthy();
    expect((await user("/api/me")).status).toBe(403);
    expect((await post(user, "restore")).status).toBe(204);
    expect(await suspendedAt(user.id)).toBeNull();
    expect(calls).toEqual([
      ["ban", user.id, true],
      ["ban", user.id, false],
    ]);
  });

  test("suspend stays when Supabase fails, restore stays suspended", async () => {
    const other = await signUp();
    broken = true;
    const res = await post(other, "suspend");
    expect(res.status).toBe(502);
    expect(await json(res)).toEqual({ error: "Supabase is down" });
    expect(await suspendedAt(other.id)).toBeTruthy();
    expect((await post(other, "restore")).status).toBe(502);
    expect(await suspendedAt(other.id)).toBeTruthy();
  });

  test("the admin cannot suspend, restore or delete themself", async () => {
    for (const res of [
      await post(admin, "suspend"),
      await post(admin, "restore"),
      await admin(`/api/admin/users/${admin.id}`, { method: "DELETE" }),
    ]) {
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: "own account" });
    }
    expect(calls).toEqual([]);
  });

  test("bad or unknown id", async () => {
    for (const id of ["abc", randomUUID()]) {
      for (const [method, path] of routes(id).slice(1)) {
        expect((await admin(path, { method })).status).toBe(404);
      }
    }
    expect(calls).toEqual([]);
  });

  test("delete and reset, with resets rate limited", async () => {
    expect((await admin(`/api/admin/users/${user.id}`, { method: "DELETE" })).status).toBe(204);
    expect(calls).toEqual([["remove", user.id]]);
    for (let i = 0; i < 5; i++) expect((await post(user, "reset-password")).status).toBe(204);
    expect(calls.at(-1)).toEqual(["sendReset", user.email]);
    expect((await post(user, "reset-password")).status).toBe(429);
  });

  test("the list includes accounts that never signed in, with join date and CV count", async () => {
    const silent = await signUp();
    const author = await signUp();
    await author("/api/cvs", { method: "POST", body: "{}" });
    await author("/api/cvs", { method: "POST", body: "{}" });
    const list = await json<Row[]>(await admin("/api/admin/users"));
    const byId = new Map(list.map((r) => [r.id, r]));
    expect(byId.get(silent.id)).toMatchObject({
      email: silent.email,
      role: "user",
      suspended: false,
      cvCount: 0,
    });
    expect(byId.get(author.id)?.cvCount).toBe(2);
    expect(Date.parse(byId.get(silent.id)?.joinedAt ?? "")).not.toBeNaN();
    expect(byId.get(admin.id)?.role).toBe("admin");
  });

  test("admin:set refuses an account that has not confirmed its email", async () => {
    const pending = await signUp();
    await db.execute(sql`update auth.users set email_confirmed_at = null where id = ${pending.id}`);
    expect(await setAdmin(pending.email)).toBe("email not confirmed");
  });

  test("admin:set makes one admin, never a second", async () => {
    const role = async (id: string) =>
      (await db.execute(sql`select role from profiles where user_id = ${id}`)).rows[0]?.role;
    const demote = () => db.execute(sql`update profiles set role = 'user' where role = 'admin'`);
    const first = await signUp();
    const second = await signUp();
    await demote();
    expect(await setAdmin("nobody@example.invalid")).toBe("unknown email");
    expect(await setAdmin(first.email.toUpperCase())).toBe("ok");
    expect(await setAdmin(first.email)).toBe("ok");
    expect(await setAdmin(second.email)).toBe("another admin");
    expect(await role(first.id)).toBe("admin");
    expect(await role(second.id)).not.toBe("admin");
    await demote();
  });

  test("seeding a local database sets up its admin, and follows a corrected email", async () => {
    const id = randomUUID();
    const seed = (email: string) =>
      execFileSync(
        process.execPath,
        [fileURLToPath(new URL("../scripts/seed.ts", import.meta.url))],
        {
          env: { ...process.env, SEED_EMAIL: email, SEED_USER_ID: id },
        },
      );
    const account = async () =>
      (
        await db.execute(sql`
          select u.email, p.role, (select count(*)::int from cvs where user_id = u.id) as cvs
          from auth.users u left join profiles p on p.user_id = u.id where u.id = ${id}`)
      ).rows[0];
    await db.execute(sql`update profiles set role = 'user' where role = 'admin'`);
    seed(`typo-${id}@example.com`);
    expect(await account()).toEqual({ email: `typo-${id}@example.com`, role: "admin", cvs: 1 });
    seed(`${id}@example.com`);
    expect(await account()).toEqual({ email: `${id}@example.com`, role: "admin", cvs: 1 });
    await db.execute(sql`update profiles set role = 'user' where role = 'admin'`);
  });
});
