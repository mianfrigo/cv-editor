import { db, profiles } from "@cv/db";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { createFactory, createMiddleware } from "hono/factory";
import { z } from "zod";
import { type AuthEnv, requireAdmin, requireUser } from "../middleware/auth.ts";
import { rateLimit } from "../middleware/ratelimit.ts";
import { AccountsError, accounts } from "../services/accounts.ts";
import { isUuid } from "./cvs.ts";

type TargetEnv = AuthEnv & { Variables: { target: { id: string; email: string } } };

/** The account named in the path. */
const target = createMiddleware<TargetEnv>(async (c, next) => {
  const id = c.req.param("id") ?? "";
  if (!isUuid(id)) return c.json({ error: "not found" }, 404);
  const { rows } = await db.execute<{ id: string; email: string | null }>(
    sql`select id, email from auth.users where id = ${id}`,
  );
  if (!rows[0]) return c.json({ error: "not found" }, 404);
  c.set("target", { id: rows[0].id, email: rows[0].email ?? "" });
  await next();
});

/** The admin cannot lock themselves out. */
const notSelf = createMiddleware<TargetEnv>(async (c, next) => {
  if (c.var.target.id === c.var.userId) return c.json({ error: "own account" }, 400);
  await next();
});

const setSuspended = (userId: string, suspendedAt: Date | null) =>
  db
    .insert(profiles)
    .values({ userId, suspendedAt })
    .onConflictDoUpdate({ target: profiles.userId, set: { suspendedAt } });

const InviteBody = z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(320)) });
// Both invitation routes send mail, so they share one allowance.
const mailLimit = rateLimit(20, 10 * 60_000);

/** Emails the invitation and marks the account as waiting for setup. False if the address is taken. */
async function sendInvitation(email: string) {
  const userId = await accounts.invite(email);
  if (!userId) return false;
  await db
    .insert(profiles)
    .values({ userId, setupPending: true })
    .onConflictDoUpdate({ target: profiles.userId, set: { setupPending: true } });
  return true;
}

type ListRow = {
  id: string;
  email: string | null;
  joined_at: string | null;
  first_name: string | null;
  last_name: string | null;
  role: "user" | "admin" | null;
  suspended: boolean;
  cv_count: number;
  invited_at: string | null;
  confirmed: boolean;
  lapsed: boolean;
  setup_pending: boolean;
};

/** Where an account stands. An invitation that was never accepted lapses after a day. */
function statusOf(r: ListRow) {
  if (r.suspended) return "suspended";
  if (r.role === "admin" || !r.setup_pending) return "active";
  if (r.confirmed) return "setting-up";
  return r.lapsed ? "expired" : "invited";
}

const iso = (at: string | null) => at && new Date(at).toISOString();

const { defineHandler } = createFactory<TargetEnv>();

export const adminRoutes = new Hono<TargetEnv>()
  .use(requireUser, requireAdmin)
  .onError((e, c) => {
    if (e instanceof AccountsError) return c.json({ error: e.message }, 502);
    throw e;
  })

  .get(
    "/users",
    defineHandler(async (c) => {
      // Accounts that never called the API have no profile row yet.
      const { rows } = await db.execute<ListRow>(sql`
      select u.id, u.email, u.created_at as joined_at, p.first_name, p.last_name, p.role,
             p.suspended_at is not null as suspended, count(c.id)::int as cv_count,
             u.invited_at, u.email_confirmed_at is not null as confirmed,
             coalesce(u.invited_at <= now() - interval '24 hours', false) as lapsed,
             coalesce(p.setup_pending, false) as setup_pending
      from auth.users u
      left join profiles p on p.user_id = u.id
      left join cvs c on c.user_id = u.id
      group by u.id, p.user_id
      order by u.created_at desc`);
      return c.json(
        rows.map((r) => ({
          id: r.id,
          email: r.email ?? "",
          firstName: r.first_name ?? "",
          lastName: r.last_name ?? "",
          role: r.role ?? "user",
          suspended: r.suspended,
          joinedAt: iso(r.joined_at),
          cvCount: r.cv_count,
          status: statusOf(r),
          invitedAt: iso(r.invited_at),
          setupPending: r.setup_pending,
        })),
      );
    }),
  )

  .post(
    "/invitations",
    mailLimit,
    defineHandler({ json: InviteBody })(async (c, { json }) => {
      // An invitation that went out but was not recorded has no profile. Inviting again repairs it.
      // Any other account is refused: an unconfirmed sign-up's password is its creator's.
      const { rows } = await db.execute<{ unrecorded: boolean }>(sql`
      select u.invited_at is not null and u.email_confirmed_at is null and p.user_id is null
             as unrecorded
      from auth.users u left join profiles p on p.user_id = u.id
      where lower(u.email) = ${json.email}`);
      if (rows.some((r) => !r.unrecorded) || !(await sendInvitation(json.email)))
        return c.json({ error: "account exists" }, 409);
      return c.body(null, 204);
    }),
  )

  .post(
    "/users/:id/resend-invitation",
    mailLimit,
    defineHandler(target, notSelf, async (c) => {
      const { id, email } = c.var.target;
      const { rows } = await db.execute<{
        pending: boolean;
        suspended: boolean;
        confirmed: boolean;
        has_cvs: boolean;
      }>(sql`
      select coalesce(p.setup_pending, false) as pending, p.suspended_at is not null as suspended,
             u.email_confirmed_at is not null as confirmed,
             exists (select 1 from cvs where user_id = u.id) as has_cvs
      from auth.users u left join profiles p on p.user_id = u.id
      where u.id = ${id}`);
      const account = rows[0];
      if (!account?.pending) return c.json({ error: "not pending" }, 409);
      if (account.suspended) return c.json({ error: "suspended" }, 409);
      // Supabase will not invite a confirmed account again, so it is replaced. Never one with CVs.
      if (account.confirmed) {
        if (account.has_cvs) return c.json({ error: "has CVs" }, 409);
        await accounts.remove(id);
      }
      const sent = await sendInvitation(email).catch((e) => {
        if (!account.confirmed || !(e instanceof AccountsError)) throw e;
        // The row leaves the list, so say what happened to it.
        throw new AccountsError(
          `The old account was removed, but the new invitation failed: ${e.message}. Invite them again.`,
        );
      });
      if (!sent) return c.json({ error: "account exists" }, 409);
      return c.body(null, 204);
    }),
  )

  // Both fail closed: suspend writes the database first, restore writes it last.
  .post(
    "/users/:id/suspend",
    defineHandler(target, notSelf, async (c) => {
      await setSuspended(c.var.target.id, new Date());
      await accounts.ban(c.var.target.id, true);
      return c.body(null, 204);
    }),
  )

  .post(
    "/users/:id/restore",
    defineHandler(target, notSelf, async (c) => {
      await accounts.ban(c.var.target.id, false);
      await setSuspended(c.var.target.id, null);
      return c.body(null, 204);
    }),
  )

  .post(
    "/users/:id/reset-password",
    defineHandler(target, rateLimit(5, 10 * 60_000), async (c) => {
      await accounts.sendReset(c.var.target.email);
      return c.body(null, 204);
    }),
  )

  .delete(
    "/users/:id",
    defineHandler(target, notSelf, async (c) => {
      await accounts.remove(c.var.target.id);
      return c.body(null, 204);
    }),
  );
