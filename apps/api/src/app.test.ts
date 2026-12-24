import { randomUUID } from "node:crypto";
import { db } from "@cv/db";
import type { CvDoc } from "@cv/schema";
import { sql } from "drizzle-orm";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, test } from "vitest";

type CvJson = {
  id: string;
  title: string;
  doc: CvDoc & { sections: Record<string, { html?: string }> };
};
const json = <T>(res: Response) => res.json() as Promise<T>;

// Needs a local Postgres with the Supabase stand-ins and migrations applied:
//   docker compose up -d && pnpm db:local-shim && pnpm db:migrate
// It adds rows to auth.users, so it only runs against a local database, never a Supabase project.
const host = new URL(process.env.DATABASE_URL ?? "postgres://x@invalid/").hostname;
const hasDb = ["localhost", "127.0.0.1", "::1"].includes(host);

// Tokens are signed with a throwaway key; the JWKS fetch is answered with its public half.
const SUPABASE_URL = "https://test-project.supabase.co";
const { publicKey, privateKey } = await generateKeyPair("ES256");
process.env.SUPABASE_URL = SUPABASE_URL;
const jwks = { keys: [{ ...(await exportJWK(publicKey)), kid: "test", alg: "ES256", use: "sig" }] };
globalThis.fetch = async () => Response.json(jwks);

const { app } = await import("./app.ts");

function token(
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
async function signUp(email: string) {
  const id = randomUUID();
  await db.execute(sql`insert into auth.users (id, email) values (${id}, ${email})`);
  const jwt = await token(id);
  return (path: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { ...init.headers, authorization: `Bearer ${jwt}` } });
}

test("health", async () => {
  expect((await app.request("/health")).status).toBe(200);
});

test("only a valid Supabase access token is accepted", async () => {
  const id = randomUUID();
  const call = (jwt: string) =>
    app.request("/api/cvs", { headers: { authorization: `Bearer ${jwt}` } });
  expect((await call("not-a-jwt")).status).toBe(401);
  expect((await call(await token(id, {}, "-1h"))).status).toBe(401); // expired
  expect((await call(await token(id, {}, "1h", "https://evil.example/auth/v1"))).status).toBe(401);
  expect((await call(await token(id, { is_anonymous: true }))).status).toBe(401);
  const other = await generateKeyPair("ES256");
  const forged = await new SignJWT({ role: "authenticated" })
    .setProtectedHeader({ alg: "ES256", kid: "test" })
    .setSubject(id)
    .setIssuer(`${SUPABASE_URL}/auth/v1`)
    .setAudience("authenticated")
    .setExpirationTime("1h")
    .sign(other.privateKey);
  expect((await call(forged)).status).toBe(401);
});

describe.skipIf(!hasDb)("cvs", () => {
  let as: Awaited<ReturnType<typeof signUp>>;
  beforeAll(async () => {
    as = await signUp(`t${Date.now()}@example.com`);
  });

  test("requires a session", async () => {
    expect((await app.request("/api/cvs")).status).toBe(401);
  });

  test("the PDF preview needs a session, an owned CV and a valid document", async () => {
    const url = "/api/cvs/00000000-0000-4000-8000-000000000000/pdf";
    const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) });
    expect((await app.request(url, post({}))).status).toBe(401);
    expect((await as(url, post({}))).status).toBe(404);
    const created = await json<CvJson>(await as("/api/cvs", { method: "POST", body: "{}" }));
    const mine = `/api/cvs/${created.id}/pdf`;
    expect((await as(mine, post({ title: "x", doc: { template: "classic" } }))).status).toBe(400);
  });

  test("create, patch, sanitise, version, restore, isolate", async () => {
    const created = await json<CvJson>(await as("/api/cvs", { method: "POST", body: "{}" }));
    expect(created.doc.template).toBe("classic");

    const patch = {
      title: "Mine",
      doc: {
        style: { accent: "#112233" },
        sections: {
          summary: { html: '<p>Hi<script>alert(1)</script> <a href="javascript:x">x</a></p>' },
        },
      },
    };
    const res = await as(`/api/cvs/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/merge-patch+json" },
      body: JSON.stringify(patch),
    });
    expect(res.status).toBe(200);
    const saved = await json<CvJson>(res);
    expect(saved.title).toBe("Mine");
    expect(saved.doc.style.accent).toBe("#112233");
    expect(saved.doc.sections.summary?.html).toBe("<p>Hi <a>x</a></p>");

    const bad = await as(`/api/cvs/${created.id}`, {
      method: "PATCH",
      body: JSON.stringify({ doc: { layout: { main: ["nope"] } } }),
    });
    expect(bad.status).toBe(400);

    const versions = await json<{ id: string }[]>(await as(`/api/cvs/${created.id}/versions`));
    expect(versions).toHaveLength(1);
    const restored = await json<CvJson>(
      await as(`/api/cvs/${created.id}/versions/${versions[0]?.id}/restore`, { method: "POST" }),
    );
    expect(restored.doc.style.accent).toBeUndefined();

    const other = await signUp(`o${Date.now()}@example.com`);
    expect((await other(`/api/cvs/${created.id}`)).status).toBe(404);
    expect((await as("/api/cvs/not-a-uuid")).status).toBe(404);
  });
});

describe.skipIf(!hasDb)("profiles table", () => {
  test("the database allows only one admin, and no other role", async () => {
    const [a, b] = [randomUUID(), randomUUID()];
    await db.execute(
      sql`insert into auth.users (id, email) values (${a}, ${`${a}@example.com`}), (${b}, ${`${b}@example.com`})`,
    );
    const rollback = new Error("rollback");
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`update profiles set role = 'user' where role = 'admin'`);
        await tx.execute(sql`insert into profiles (user_id, role) values (${a}, 'admin')`);
        await expect(
          tx.transaction((sp) =>
            sp.execute(sql`insert into profiles (user_id, role) values (${b}, 'admin')`),
          ),
        ).rejects.toMatchObject({ cause: { code: "23505" } });
        await expect(
          tx.transaction((sp) =>
            sp.execute(sql`insert into profiles (user_id, role) values (${b}, 'root')`),
          ),
        ).rejects.toMatchObject({ cause: { code: "23514" } });
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  });
});

describe.skipIf(!hasDb)("profile loading", () => {
  const newUser = async () => {
    const id = randomUUID();
    await db.execute(
      sql`insert into auth.users (id, email) values (${id}, ${`${id}@example.com`})`,
    );
    return id;
  };
  const get = async (id: string, path = "/api/me", claims: Record<string, unknown> = {}) =>
    app.request(path, { headers: { authorization: `Bearer ${await token(id, claims)}` } });
  const names = async (name: unknown) => {
    const res = await get(await newUser(), "/api/me", { user_metadata: { name } });
    return json<{ firstName: string; lastName: string }>(res);
  };

  test("a new user gets one active user profile", async () => {
    const id = await newUser();
    const all = await Promise.all(Array.from({ length: 5 }, () => get(id)));
    expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await json(all[0] as Response)).toMatchObject({ role: "user" });
    const rows = await db.execute(sql`select suspended_at from profiles where user_id = ${id}`);
    expect(rows.rows).toEqual([{ suspended_at: null }]);
  });

  test("the name comes from sign-up data, capped", async () => {
    expect(await names("Ada King Lovelace")).toMatchObject({
      firstName: "Ada",
      lastName: "King Lovelace",
    });
    expect(await names(42)).toMatchObject({ firstName: "", lastName: "" });
    expect((await names("a".repeat(1000))).firstName).toHaveLength(200);
    expect(await names("A\u0000da")).toMatchObject({ firstName: "Ada" });
  });

  test("a suspended user is refused everywhere", async () => {
    const id = await newUser();
    await get(id);
    await db.execute(sql`update profiles set suspended_at = now() where user_id = ${id}`);
    const bearer = { authorization: `Bearer ${await token(id)}` };
    for (const [path, method] of [
      ["/api/me", "GET"],
      ["/api/cvs", "GET"],
      ["/api/ai/suggest", "POST"],
    ] as const) {
      const res = await app.request(path, { method, headers: bearer });
      expect(res.status).toBe(403);
      expect(await json(res)).toEqual({ error: "suspended" });
    }
  });

  test("a token for a deleted account is 401", async () => {
    expect((await get(randomUUID())).status).toBe(401);
  });
});
