import type { CvDoc } from "@cv/schema";
import { beforeAll, describe, expect, test } from "vitest";

type CvJson = {
  id: string;
  title: string;
  doc: CvDoc & { sections: Record<string, { html?: string }> };
};
const json = <T>(res: Response) => res.json() as Promise<T>;

// Needs Postgres with migrations applied (docker compose up -d && pnpm db:migrate).
const hasDb = Boolean(process.env.DATABASE_URL);
process.env.BETTER_AUTH_SECRET ??= "test-secret-test-secret-test-secret";
process.env.BETTER_AUTH_URL ??= "http://localhost:3000";

const { app } = await import("./app.ts");

async function signUp(email: string) {
  const res = await app.request("/api/auth/sign-up/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "correct-horse-battery", name: "Test" }),
  });
  expect(res.status).toBe(200);
  const cookie = res.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("no session cookie");
  return (path: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { ...init.headers, cookie } });
}

test("health", async () => {
  expect((await app.request("/health")).status).toBe(200);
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
