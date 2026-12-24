import { db, profiles } from "@cv/db";
import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

type Profile = typeof profiles.$inferSelect;

export type AuthEnv = { Variables: { userId: string; email: string; profile: Profile } };

let keys: JWTVerifyGetKey | undefined;

/** The project's public signing keys: fetched from Supabase on first use, then cached by jose. */
const getKeys = () =>
  (keys ??= createRemoteJWKSet(
    new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`),
  ));

/** Who a valid Supabase access token belongs to, or undefined. */
export async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, getKeys(), {
      issuer: `${process.env.SUPABASE_URL}/auth/v1`,
      audience: "authenticated",
      // Asymmetric keys only, so a token cannot be forged with the public key as an HMAC secret.
      algorithms: ["ES256", "RS256", "EdDSA"],
    });
    if (payload.is_anonymous === true || !payload.sub) return undefined;
    const meta = payload.user_metadata as { name?: unknown } | undefined;
    return {
      id: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof meta?.name === "string" ? meta.name : "",
    };
  } catch {
    return undefined;
  }
}

/** The sign-up name is whatever the user typed: split at the first space and capped. */
function splitName(name: string) {
  // Postgres text cannot hold a NUL.
  const [first = "", ...rest] = name.replaceAll("\u0000", "").trim().split(/\s+/);
  return { firstName: first.slice(0, 200), lastName: rest.join(" ").slice(0, 200) };
}

/** The account's profile, made on its first request. Undefined if the account no longer exists. */
async function loadProfile(userId: string, name: string): Promise<Profile | undefined> {
  const find = () =>
    db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .then((r) => r[0]);
  const found = await find();
  if (found) return found;
  try {
    await db
      .insert(profiles)
      .values({ userId, ...splitName(name) })
      .onConflictDoNothing();
  } catch (e) {
    // Foreign key violation: the token outlived its account.
    if ((e as { cause?: { code?: string } }).cause?.code === "23503") return undefined;
    throw e;
  }
  return find();
}

/** A signed-in, not suspended account. Sets userId, email and profile. */
export const requireUser = createMiddleware<AuthEnv>(async (c, next) => {
  const token = c.req.header("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const user = token ? await verifyToken(token) : undefined;
  const profile = user && (await loadProfile(user.id, user.name));
  if (!user || !profile) return c.json({ error: "unauthorized" }, 401);
  if (profile.suspendedAt) return c.json({ error: "suspended" }, 403);
  c.set("userId", user.id);
  c.set("email", user.email);
  c.set("profile", profile);
  await next();
});

/** Run it after requireUser. The role comes from the database, never from the token. */
export const requireAdmin = createMiddleware<AuthEnv>(async (c, next) => {
  if (c.var.profile.role !== "admin") return c.json({ error: "forbidden" }, 403);
  await next();
});
