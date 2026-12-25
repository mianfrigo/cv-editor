import { db, profiles } from "@cv/db";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { createFactory, createMiddleware } from "hono/factory";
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

type ListRow = {
  id: string;
  email: string | null;
  joined_at: string | null;
  first_name: string | null;
  last_name: string | null;
  role: "user" | "admin" | null;
  suspended: boolean;
  cv_count: number;
};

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
             p.suspended_at is not null as suspended, count(c.id)::int as cv_count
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
          joinedAt: r.joined_at && new Date(r.joined_at).toISOString(),
          cvCount: r.cv_count,
        })),
      );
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
