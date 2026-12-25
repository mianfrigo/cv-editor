import { randomUUID } from "node:crypto";
import { db } from "@cv/db";
import { sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { AccountsError, accounts } from "../services/accounts.ts";
import { app, hasDb, json, signUp } from "../test/testing.ts";

type User = Awaited<ReturnType<typeof signUp>>;
type Row = {
  id: string;
  email: string;
  status: string;
  invitedAt: string | null;
  setupPending: boolean;
};

/** Supabase is never called: the admin API is replaced by stand-ins for what it does. */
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
  sendReset: record("sendReset"),
  async remove(id: string) {
    await record("remove")(id);
    await db.execute(sql`delete from auth.users where id = ${id}`);
  },
  async invite(email: string) {
    await record("invite")(email);
    // As Supabase does: a new account, or a fresh link for one that has not accepted.
    const { rows } = await db.execute<{ id: string; confirmed: boolean }>(sql`
      insert into auth.users (email, invited_at, email_confirmed_at) values (${email}, now(), null)
      on conflict (email) do update set invited_at = now()
      returning id, email_confirmed_at is not null as confirmed`);
    return rows[0]?.confirmed ? null : (rows[0]?.id ?? null);
  },
});
const standIn = accounts.invite;

/** An account as an invitation leaves it. Made directly, so it does not count against the limit. */
async function invitee({ confirmed = false, hoursAgo = 0, pending = true } = {}) {
  const id = randomUUID();
  const email = `${id}@example.com`;
  await db.execute(sql`
    insert into auth.users (id, email, invited_at, email_confirmed_at)
    values (${id}, ${email}, now() - make_interval(hours => ${hoursAgo}::int),
            case when ${confirmed}::boolean then now() end)`);
  await db.execute(sql`insert into profiles (user_id, setup_pending) values (${id}, ${pending})`);
  return { id, email };
}

const accountFor = async (email: string) =>
  (await db.execute<{ id: string }>(sql`select id from auth.users where email = ${email}`)).rows[0]
    ?.id;

describe.skipIf(!hasDb)("invitations", () => {
  let admin: User;
  let user: User;
  const invite = (body: unknown) =>
    admin("/api/admin/invitations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const resend = (id: string) =>
    admin(`/api/admin/users/${id}/resend-invitation`, { method: "POST" });
  const listed = async (id: string) =>
    (await json<Row[]>(await admin("/api/admin/users"))).find((r) => r.id === id);
  const refused = async (res: Response, error: string) => {
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error });
  };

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
    accounts.invite = standIn;
  });

  test("only the admin invites or resends", async () => {
    const paths = ["/api/admin/invitations", `/api/admin/users/${user.id}/resend-invitation`];
    for (const path of paths) {
      const init = {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: `${randomUUID()}@example.com` }),
      };
      expect((await user(path, init)).status).toBe(403);
      expect((await app.request(path, init)).status).toBe(401);
    }
    expect(calls).toEqual([]);
  });

  test("an invitation makes a pending account", async () => {
    const name = randomUUID();
    const email = `new-${name}@example.com`;
    expect((await invite({ email: `  New-${name}@Example.com ` })).status).toBe(204);
    expect(calls).toEqual([["invite", email]]);
    const id = await accountFor(email);
    const row = await listed(id ?? "");
    expect(row).toMatchObject({ email, status: "invited", setupPending: true });
    expect(Date.parse(row?.invitedAt ?? "")).not.toBeNaN();
  });

  test("an address with an account is refused", async () => {
    await refused(await invite({ email: user.email.toUpperCase() }), "account exists");
    expect(calls).toEqual([]);
  });

  test("a bad address is refused", async () => {
    expect((await invite({ email: "nope" })).status).toBe(400);
    expect((await invite({})).status).toBe(400);
    const bare = await admin("/api/admin/invitations", {
      method: "POST",
      body: JSON.stringify({ email: `${randomUUID()}@example.com` }),
    });
    expect(bare.status).toBe(400);
    expect(calls).toEqual([]);
  });

  test("status follows the invitation", async () => {
    const status = async (id: string) => (await listed(id))?.status;
    expect(await status((await invitee({ hoursAgo: 23 })).id)).toBe("invited");
    const old = await invitee({ hoursAgo: 24 });
    expect(await status(old.id)).toBe("expired");
    await db.execute(sql`update auth.users set email_confirmed_at = now() where id = ${old.id}`);
    expect(await status(old.id)).toBe("setting-up");
    await admin(`/api/admin/users/${old.id}/suspend`, { method: "POST" });
    expect(await status(old.id)).toBe("suspended");
    expect(await status(user.id)).toBe("active");
  });

  test("resend sends again while not accepted", async () => {
    const old = await invitee({ hoursAgo: 30 });
    expect((await resend(old.id)).status).toBe(204);
    expect(calls).toEqual([["invite", old.email]]);
    expect(await accountFor(old.email)).toBe(old.id);
    expect((await listed(old.id))?.status).toBe("invited");
  });

  test("resend replaces an accepted, unfinished account", async () => {
    const half = await invitee({ confirmed: true });
    expect((await resend(half.id)).status).toBe(204);
    expect(calls).toEqual([
      ["remove", half.id],
      ["invite", half.email],
    ]);
    const id = (await accountFor(half.email)) ?? "";
    expect(id).not.toBe(half.id);
    expect(await listed(id)).toMatchObject({ status: "invited", setupPending: true });
  });

  test("resend is refused for an account with CVs", async () => {
    const author = await invitee({ confirmed: true });
    await db.execute(
      sql`insert into cvs (user_id, title, doc) values (${author.id}, 'CV', '{}'::jsonb)`,
    );
    await refused(await resend(author.id), "has CVs");
    expect(calls).toEqual([]);
  });

  test("resend is refused when not pending, or suspended", async () => {
    await refused(await resend(user.id), "not pending");
    const stopped = await invitee();
    await db.execute(sql`update profiles set suspended_at = now() where user_id = ${stopped.id}`);
    await refused(await resend(stopped.id), "suspended");
    expect(calls).toEqual([]);
  });

  test("a failed invitation leaves nothing behind", async () => {
    broken = true;
    const email = `${randomUUID()}@example.com`;
    const res = await invite({ email });
    expect(res.status).toBe(502);
    expect(await json(res)).toEqual({ error: "Supabase is down" });
    expect(await accountFor(email)).toBeUndefined();
  });

  test("a failed resend can be repeated as a new invitation", async () => {
    const half = await invitee({ confirmed: true });
    accounts.invite = async () => {
      throw new AccountsError("Supabase is down");
    };
    const res = await resend(half.id);
    expect(res.status).toBe(502);
    expect(await json(res)).toEqual({
      error:
        "The old account was removed, but the new invitation failed: Supabase is down. Invite them again.",
    });
    expect(await accountFor(half.email)).toBeUndefined();
    accounts.invite = standIn;
    expect((await invite({ email: half.email })).status).toBe(204);
  });

  test("an invitation that was sent but not recorded can be sent again", async () => {
    const email = `${randomUUID()}@example.com`;
    accounts.invite = async (address) => {
      await standIn(address);
      throw new AccountsError("Supabase is down");
    };
    expect((await invite({ email })).status).toBe(502);
    accounts.invite = standIn;
    expect((await invite({ email })).status).toBe(204);
    const id = (await accountFor(email)) ?? "";
    expect(await listed(id)).toMatchObject({ status: "invited", setupPending: true });
  });

  test("an unconfirmed sign-up is not invited into", async () => {
    // Someone else chose its password.
    const email = `${randomUUID()}@example.com`;
    await db.execute(
      sql`insert into auth.users (email, email_confirmed_at) values (${email}, null)`,
    );
    await refused(await invite({ email }), "account exists");
    expect(calls).toEqual([]);
  });

  test("invitations are rate limited", async () => {
    // An address with an account: nothing is sent, the request still counts.
    let res = await invite({ email: user.email });
    for (let i = 0; i < 20 && res.status !== 429; i++) res = await invite({ email: user.email });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

describe.skipIf(!hasDb)("setup", () => {
  const details = {
    firstName: "  Ada ",
    lastName: "King",
    headline: "Engineer",
    phone: "",
    country: "Germany",
    state: "",
    city: " Munich ",
  };
  async function invited() {
    const as = await signUp();
    await db.execute(sql`insert into profiles (user_id, setup_pending) values (${as.id}, true)`);
    return as;
  }
  const finish = (as: User, body: unknown) =>
    as("/api/me/setup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const me = async (as: User) => json<Record<string, unknown>>(await as("/api/me"));

  test("an invitee is told setup is pending", async () => {
    expect(await me(await invited())).toMatchObject({ setupPending: true });
  });

  test("blank names are refused and setup stays pending", async () => {
    const as = await invited();
    expect((await finish(as, { ...details, firstName: "  " })).status).toBe(400);
    expect((await finish(as, { ...details, lastName: "\u0000" })).status).toBe(400);
    expect(await me(as)).toMatchObject({ setupPending: true, firstName: "" });
  });

  test("finishing saves the details and makes the account active", async () => {
    const as = await invited();
    const res = await finish(as, details);
    expect(res.status).toBe(200);
    const saved = { ...details, firstName: "Ada", city: "Munich", setupPending: false };
    expect(await json(res)).toMatchObject(saved);
    const admin = await signUp();
    await admin("/api/me");
    await db.execute(sql`update profiles set role = 'user' where role = 'admin'`);
    await db.execute(sql`update profiles set role = 'admin' where user_id = ${admin.id}`);
    const list = await json<Row[]>(await admin("/api/admin/users"));
    expect(list.find((r) => r.id === as.id)).toMatchObject({ status: "active" });
  });

  test("setup cannot set the role", async () => {
    const as = await invited();
    expect((await finish(as, { ...details, role: "admin" })).status).toBe(400);
    expect(await me(as)).toMatchObject({ role: "user", setupPending: true });
  });

  test("a suspended invitee cannot finish", async () => {
    const as = await invited();
    await db.execute(sql`update profiles set suspended_at = now() where user_id = ${as.id}`);
    expect((await finish(as, details)).status).toBe(403);
  });
});
