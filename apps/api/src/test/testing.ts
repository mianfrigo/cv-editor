// Helpers for the API tests. Importing this answers the JWKS fetch with a throwaway key.
import { randomUUID } from "node:crypto";
import { db } from "@cv/db";
import { sql } from "drizzle-orm";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

// Needs a local Postgres with the Supabase stand-ins and migrations applied:
//   docker compose up -d && pnpm db:local-shim && pnpm db:migrate
// The tests add rows to auth.users, so they only run against a local database.
const host = new URL(process.env.DATABASE_URL ?? "postgres://x@invalid/").hostname;
export const hasDb = ["localhost", "127.0.0.1", "::1"].includes(host);

export const SUPABASE_URL = "https://test-project.supabase.co";
const { publicKey, privateKey } = await generateKeyPair("ES256");
process.env.SUPABASE_URL = SUPABASE_URL;
const jwks = { keys: [{ ...(await exportJWK(publicKey)), kid: "test", alg: "ES256", use: "sig" }] };
globalThis.fetch = async () => Response.json(jwks);

export const { app } = await import("../app.ts");

export const json = <T>(res: Response) => res.json() as Promise<T>;

export function token(
  sub: string,
  claims: Record<string, unknown> = {},
  exp = "1h",
  issuer = `${SUPABASE_URL}/auth/v1`,
) {
  return new SignJWT({ role: "authenticated", ...claims })
    .setProtectedHeader({ alg: "ES256", kid: "test" })
    .setSubject(sub)
    .setIssuer(issuer)
    .setAudience("authenticated")
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(privateKey);
}

/** A user row (as Supabase Auth would have made) and a fetch that signs in as them. */
export async function signUp(email = `${randomUUID()}@example.com`, claims = {}) {
  const id = randomUUID();
  await db.execute(sql`insert into auth.users (id, email) values (${id}, ${email})`);
  const jwt = await token(id, { email, ...claims });
  const call = (path: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { ...init.headers, authorization: `Bearer ${jwt}` } });
  return Object.assign(call, { id, email });
}
