import { createMiddleware } from "hono/factory";
import { createLocalJWKSet, createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

export type AuthEnv = { Variables: { userId: string } };

let keys: JWTVerifyGetKey | undefined;

/** The project's public signing keys: fetched (and cached) from Supabase, or given inline for tests. */
function getKeys() {
  if (keys) return keys;
  if (process.env.SUPABASE_JWKS) {
    keys = createLocalJWKSet(JSON.parse(process.env.SUPABASE_JWKS));
  } else {
    const base = process.env.SUPABASE_URL;
    if (!base) throw new Error("SUPABASE_URL is not set");
    keys = createRemoteJWKSet(new URL(`${base}/auth/v1/.well-known/jwks.json`));
  }
  return keys;
}

/** The user id (`sub`) of a valid Supabase access token, or undefined. */
export async function verifyToken(token: string): Promise<string | undefined> {
  try {
    const { payload } = await jwtVerify(token, getKeys(), {
      issuer: `${process.env.SUPABASE_URL}/auth/v1`,
      audience: "authenticated",
      // Asymmetric keys only, so a token cannot be forged with the public key as an HMAC secret.
      algorithms: ["ES256", "RS256", "EdDSA"],
    });
    return payload.is_anonymous === true ? undefined : payload.sub;
  } catch {
    return undefined;
  }
}

export const requireUser = createMiddleware<AuthEnv>(async (c, next) => {
  const token = c.req.header("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const userId = token && (await verifyToken(token));
  if (!userId) return c.json({ error: "unauthorized" }, 401);
  c.set("userId", userId);
  await next();
});
