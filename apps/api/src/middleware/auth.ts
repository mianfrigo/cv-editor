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
      requiredClaims: ["exp"],
      // Asymmetric keys only, so a token cannot be forged with the public key as an HMAC secret.
      algorithms: ["ES256", "RS256", "EdDSA"],
    });
    if (payload.is_anonymous === true || !payload.sub) return undefined;
    const meta = payload.user_metadata as Record<string, unknown> | undefined;
    // Whatever was typed at sign-up: a string, or nothing.
    const text = (value: unknown) => (typeof value === "string" ? value : "");
    return {
      id: payload.sub,
      email: text(payload.email),
      name: text(meta?.name),
      firstName: text(meta?.first_name),
      lastName: text(meta?.last_name),
    };
  } catch {
    return undefined;
  }
}

type SignUpNames = { name: string; firstName: string; lastName: string };

/**
 * The names a new profile starts with, capped. An account that signed up with a single name has
 * it split at the first space.
 */
function namesOf({ name, firstName, lastName }: SignUpNames) {
  // Postgres text cannot hold a NUL.
  const clean = (s: string) => s.replaceAll("\u0000", "").trim().slice(0, 200);
  if (clean(firstName) || clean(lastName)) {
    return { firstName: clean(firstName), lastName: clean(lastName) };
  }
  const [first = "", ...rest] = clean(name).split(/\s+/);
  return { firstName: first, lastName: rest.join(" ") };
}

/** The account's profile, made on its first request. Undefined if the account no longer exists. */
async function loadProfile(userId: string, names: SignUpNames): Promise<Profile | undefined> {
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
      .values({ userId, ...namesOf(names) })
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
  const profile = user && (await loadProfile(user.id, user));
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
