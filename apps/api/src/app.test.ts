import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { PDFDocument } from "@cantoo/pdf-lib";
import { db } from "@cv/db";
import { CV_FILE_NAME, type CvDoc, parseCvFile, sampleDoc } from "@cv/schema";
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

const { chromium } = await import("playwright");
const hasChromium = existsSync(chromium.executablePath());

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
async function signUp(email: string, claims: Record<string, unknown> = {}) {
  const id = randomUUID();
  await db.execute(sql`insert into auth.users (id, email) values (${id}, ${email})`);
  const jwt = await token(id, claims);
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

  test("a new CV can start from an imported document", async () => {
    const doc = sampleDoc();
    doc.sections.summary = {
      type: "text",
      label: "Summary",
      html: "<p>Hi<script>alert(1)</script></p>",
    };
    const create = (body: unknown) =>
      as("/api/cvs", { method: "POST", body: JSON.stringify(body) });
    const res = await create({ title: "Imported", doc });
    expect(res.status).toBe(201);
    const made = await json<CvJson>(res);
    expect(made.title).toBe("Imported");
    expect(made.doc.sections.summary?.html).toBe("<p>Hi</p>");
    expect((await create({ doc: { template: "classic" } })).status).toBe(400);
  });

  test.skipIf(!hasChromium)(
    "an exported PDF carries the CV",
    async () => {
      const created = await json<CvJson>(await as("/api/cvs", { method: "POST", body: "{}" }));
      const res = await as(`/api/cvs/${created.id}/pdf`, {
        method: "POST",
        body: JSON.stringify({ title: "Out", doc: sampleDoc() }),
      });
      expect(res.status).toBe(200);
      const pdf = await PDFDocument.load(new Uint8Array(await res.arrayBuffer()));
      const file = pdf.getAttachments().find((a) => a.name === CV_FILE_NAME);
      expect(parseCvFile(new TextDecoder().decode(file?.data))).toEqual({
        ok: true,
        title: "Out",
        doc: sampleDoc(),
      });
    },
    30_000,
  );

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

describe.skipIf(!hasDb)("database", () => {
  test("no public table is open to Supabase's data API", async () => {
    const { rows } = await db.execute<{ name: string; rls: boolean; granted: boolean }>(sql`
      select c.relname as name, c.relrowsecurity as rls,
        has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate') or
        has_table_privilege('authenticated', c.oid, 'select,insert,update,delete,truncate')
          as granted
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p')`);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    expect(rows.filter((t) => !t.rls || t.granted)).toEqual([]);
  });

  test("a token that never expires is refused", async () => {
    const id = randomUUID();
    await db.execute(
      sql`insert into auth.users (id, email) values (${id}, ${`${id}@example.com`})`,
    );
    const jwt = await new SignJWT({ role: "authenticated" })
      .setProtectedHeader({ alg: "ES256", kid: "test" })
      .setSubject(id)
      .setIssuer(`${SUPABASE_URL}/auth/v1`)
      .setAudience("authenticated")
      .sign(privateKey);
    const res = await app.request("/api/me", { headers: { authorization: `Bearer ${jwt}` } });
    expect(res.status).toBe(401);
  });

  test("restoring a version sanitises it again", async () => {
    const as = await signUp(`r${randomUUID()}@example.com`);
    const { id } = await json<CvJson>(await as("/api/cvs", { method: "POST" }));
    const { rows } = await db.execute<{ id: string }>(sql`
      insert into cv_versions (cv_id, reason, doc)
      select id, 'autosave',
        jsonb_set(doc, '{sections,summary,html}', '"<p>ok</p><script>x()</script>"')
      from cvs where cvs.id = ${id} returning id`);
    const res = await as(`/api/cvs/${id}/versions/${rows[0]?.id}/restore`, { method: "POST" });
    expect((await json<CvJson>(res)).doc.sections.summary?.html).toBe("<p>ok</p>");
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

  test("first and last name from sign-up win over the single name", async () => {
    const meta = async (user_metadata: unknown) =>
      json(await get(await newUser(), "/api/me", { user_metadata }));
    expect(
      await meta({ name: "Mary Ann van Dyke", first_name: "Mary Ann", last_name: "van Dyke" }),
    ).toMatchObject({ firstName: "Mary Ann", lastName: "van Dyke" });
    expect(await meta({ name: "Ada King", first_name: 5 })).toMatchObject({
      firstName: "Ada",
      lastName: "King",
    });
    expect(await meta({ first_name: "a".repeat(300), last_name: "B\u0000o" })).toMatchObject({
      firstName: "a".repeat(200),
      lastName: "Bo",
    });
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

describe.skipIf(!hasDb)("own details", () => {
  const signIn = async () => {
    const as = await signUp(`${randomUUID()}@example.com`);
    const patch = (body: unknown) =>
      as("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      });
    const me = async () => json<Record<string, unknown>>(await as("/api/me"));
    return { as, patch, me };
  };
  const photo = "data:image/jpeg;base64,AAAA";

  test("saved details come back, and the photo can be removed", async () => {
    const { patch, me } = await signIn();
    const details = {
      firstName: "Ada",
      lastName: "King",
      headline: "Engineer",
      phone: "+44 1",
      country: "Germany",
      state: "Bavaria",
      city: "Munich",
      photo,
    };
    const res = await patch(details);
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ ...details, role: "user" });
    expect(await me()).toMatchObject(details);
    await patch({ photo: null, city: "" });
    expect(await me()).toMatchObject({ photo: null, city: "", firstName: "Ada" });
  });

  test("role, suspension and bad values are refused and change nothing", async () => {
    const { as, patch, me } = await signIn();
    const before = await me();
    for (const body of [
      { role: "admin" },
      { suspendedAt: null },
      { firstName: "x", userId: randomUUID() },
      { photo: "javascript:x" },
      { city: "a".repeat(201) },
      { city: 5 },
      "not json",
      "[]",
    ]) {
      expect((await patch(body)).status).toBe(400);
    }
    // Sent without saying it is JSON, so it would not be read: refused, not reported as saved.
    const untyped = await as("/api/me", {
      method: "PATCH",
      body: JSON.stringify({ city: "Rome" }),
    });
    expect(untyped.status).toBe(400);
    expect(await me()).toEqual(before);
  });

  test("stray spaces are not kept, so they cannot print on a CV", async () => {
    const { patch } = await signIn();
    const res = await patch({ city: "  Munich ", headline: "   " });
    expect(await json(res)).toMatchObject({ city: "Munich", headline: "" });
  });

  test("an empty change is fine, and a NUL is dropped", async () => {
    const { patch } = await signIn();
    expect((await patch({})).status).toBe(200);
    const res = await patch({ city: "Mu\u0000nich" });
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ city: "Munich" });
  });
});

describe.skipIf(!hasDb)("a new CV", () => {
  test("starts with the account's details", async () => {
    const email = `${randomUUID()}@example.com`;
    const as = await signUp(email, { email });
    const create = async (details: unknown) => {
      await as("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      });
      const cv = await json<CvJson>(await as("/api/cvs", { method: "POST", body: "{}" }));
      return cv.doc.sections.profile;
    };
    const photo = "data:image/png;base64,AAAA";
    expect(
      await create({
        firstName: "Ada",
        lastName: "King",
        headline: "Engineer",
        phone: "+44 1",
        country: "Germany",
        state: "Bavaria",
        city: "Munich",
        photo,
      }),
    ).toMatchObject({
      fullName: "Ada King",
      headline: "Engineer",
      email,
      phone: "+44 1",
      location: "Munich, Germany",
      photo,
    });
    expect(await create({ city: "", photo: null })).toMatchObject({ location: "Bavaria, Germany" });
    expect(await create({ state: "" })).toMatchObject({ location: "Germany" });
  });
});
