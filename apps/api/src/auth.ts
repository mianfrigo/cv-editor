import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

export type AuthEnv = { Variables: { userId: string } };

let keys: JWTVerifyGetKey | undefined;

/** The project's public signing keys: fetched from Supabase on first use, then cached by jose. */
const getKeys = () =>
  (keys ??= createRemoteJWKSet(
    new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`),
  ));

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
