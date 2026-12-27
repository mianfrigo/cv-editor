// Bounds on what one account, or one request, can make the API do.
import { db } from "@cv/db";
import { starterDoc } from "@cv/schema";
import { sql } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { htmlToPdf } from "../services/pdf.ts";
import { app, hasDb, json, signUp } from "../test/testing.ts";

// The stand-in PDFs below are empty, so there is nothing to attach the CV to.
vi.mock("../services/cvFile.ts", () => ({ attachCv: async (pdf: Uint8Array) => pdf }));
vi.mock("../services/pdf.ts", async (original) => ({
  ...(await original<typeof import("../services/pdf.ts")>()),
  htmlToPdf: vi.fn(),
}));

test("an oversized body is refused before any route reads it", async () => {
  const res = await app.request("/api/cvs", { method: "POST", body: "x".repeat(3_000_000) });
  expect(res.status).toBe(413);
});

test("no response can be framed or run an inline script", async () => {
  const { headers } = await app.request("/health");
  expect(headers.get("x-frame-options")).toBe("DENY");
  const policy = headers.get("content-security-policy");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("script-src 'self';");
});

describe.skipIf(!hasDb)("per account", () => {
  const newCv = async (as: Awaited<ReturnType<typeof signUp>>) =>
    json<{ id: string }>(await as("/api/cvs", { method: "POST" }));

  test("the number of CVs is capped, simultaneous requests included", async () => {
    const as = await signUp();
    const all = await Promise.all(
      Array.from({ length: 25 }, () => as("/api/cvs", { method: "POST" })),
    );
    expect(all.filter((r) => r.status === 201)).toHaveLength(20);
    expect(all.filter((r) => r.status === 409)).toHaveLength(5);
  });

  test("only the newest versions of a CV are kept", async () => {
    const as = await signUp();
    const { id } = await newCv(as);
    await db.execute(sql`
      insert into cv_versions (cv_id, doc, reason, created_at)
      select ${id}, doc, 'autosave', now() - make_interval(mins => n)
      from cvs, generate_series(1, 60) n where cvs.id = ${id}`);
    const list = async () => json<{ id: string }[]>(await as(`/api/cvs/${id}/versions`));
    const oldest = (await list()).at(-1)?.id;
    const res = await as(`/api/cvs/${id}/versions/${oldest}/restore`, { method: "POST" });
    expect(res.status).toBe(200);
    const kept = await list();
    expect(kept).toHaveLength(50);
    expect(kept.map((v) => v.id)).not.toContain(oldest);
  });

  test("an export with page numbers on asks for the footer that prints them", async () => {
    vi.mocked(htmlToPdf).mockResolvedValue(new Uint8Array());
    const as = await signUp();
    const { id } = await newCv(as);
    const doc = starterDoc();
    doc.style.pageNumbers = true;
    const body = JSON.stringify({ title: "t", doc });
    expect((await as(`/api/cvs/${id}/pdf`, { method: "POST", body })).status).toBe(200);
    expect(vi.mocked(htmlToPdf).mock.lastCall?.[1]).toContain('class="pageNumber"');
    vi.mocked(htmlToPdf).mockReset();
  });

  test("one export at a time, without holding up anyone else", async () => {
    let finish = () => {};
    vi.mocked(htmlToPdf)
      .mockImplementationOnce(() => new Promise((done) => (finish = () => done(new Uint8Array()))))
      .mockResolvedValue(new Uint8Array());
    const [a, b] = [await signUp(), await signUp()];
    const [cvA, cvB] = [await newCv(a), await newCv(b)];
    const body = JSON.stringify({ title: "t", doc: starterDoc() });
    const pdf = (as: typeof a, id: string) => as(`/api/cvs/${id}/pdf`, { method: "POST", body });

    const first = pdf(a, cvA.id);
    await vi.waitFor(() => expect(htmlToPdf).toHaveBeenCalledTimes(1));
    expect((await pdf(a, cvA.id)).status).toBe(503);
    expect((await pdf(b, cvB.id)).status).toBe(200);
    finish();
    expect((await first).status).toBe(200);
    expect((await pdf(a, cvA.id)).status).toBe(200);
  });
});
