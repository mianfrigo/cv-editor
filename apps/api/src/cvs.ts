import { cvs, cvVersions, db } from "@cv/db";
import { renderCv } from "@cv/render";
import { CvPatchable, mergePatch, starterDoc } from "@cv/schema";
import { and, desc, eq } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { type AuthEnv, requireUser } from "./auth.ts";
import { htmlToPdf } from "./pdf.ts";
import { sanitizeDoc } from "./sanitize.ts";

const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;

type Row = typeof cvs.$inferSelect;
const dto = (r: Row) => ({ id: r.id, title: r.title, doc: r.doc, updatedAt: r.updatedAt });

function owned(id: string, userId: string) {
  return db
    .select()
    .from(cvs)
    .where(and(eq(cvs.id, id), eq(cvs.userId, userId)))
    .then((r) => r[0]);
}

const pdfResponse = (c: Context, pdf: Uint8Array, disposition: string) =>
  c.body(new Uint8Array(pdf), 200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": disposition,
  });

const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export const cvRoutes = new Hono<AuthEnv>()
  .use(requireUser)
  .use("/:id/*", async (c, next) => {
    if (!isUuid(c.req.param("id") ?? "")) return c.json({ error: "not found" }, 404);
    await next();
  })

  .get("/", async (c) => {
    const rows = await db
      .select({ id: cvs.id, title: cvs.title, doc: cvs.doc, updatedAt: cvs.updatedAt })
      .from(cvs)
      .where(eq(cvs.userId, c.var.userId))
      .orderBy(desc(cvs.updatedAt));
    return c.json(rows);
  })

  .post("/", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { title?: unknown };
    const title =
      typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Untitled CV";
    const [row] = await db
      .insert(cvs)
      .values({ userId: c.var.userId, title: title.slice(0, 200), doc: starterDoc() })
      .returning();
    return c.json(dto(row as Row), 201);
  })

  .get("/:id", async (c) => {
    const row = await owned(c.req.param("id"), c.var.userId);
    return row ? c.json(dto(row)) : c.json({ error: "not found" }, 404);
  })

  // JSON merge patch (RFC 7386) on { title, doc }.
  .patch("/:id", async (c) => {
    const row = await owned(c.req.param("id"), c.var.userId);
    if (!row) return c.json({ error: "not found" }, 404);
    const patch = await c.req.json().catch(() => undefined);
    if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
      return c.json({ error: "body must be a JSON merge patch object" }, 400);
    }
    const parsed = CvPatchable.safeParse(mergePatch({ title: row.title, doc: row.doc }, patch));
    if (!parsed.success) return c.json({ error: "invalid", issues: parsed.error.issues }, 400);

    // ponytail: last write wins between two open tabs. Add an If-Match on
    // updatedAt if that ever bites.
    const updated = await db.transaction(async (tx) => {
      const [latest] = await tx
        .select({ createdAt: cvVersions.createdAt })
        .from(cvVersions)
        .where(eq(cvVersions.cvId, row.id))
        .orderBy(desc(cvVersions.createdAt))
        .limit(1);
      if (!latest || Date.now() - latest.createdAt.getTime() > SNAPSHOT_EVERY_MS) {
        await tx.insert(cvVersions).values({ cvId: row.id, doc: row.doc, reason: "autosave" });
      }
      const [u] = await tx
        .update(cvs)
        .set({ title: parsed.data.title, doc: sanitizeDoc(parsed.data.doc), updatedAt: new Date() })
        .where(eq(cvs.id, row.id))
        .returning();
      return u as Row;
    });
    return c.json(dto(updated));
  })

  .delete("/:id", async (c) => {
    await db.delete(cvs).where(and(eq(cvs.id, c.req.param("id")), eq(cvs.userId, c.var.userId)));
    return c.body(null, 204);
  })

  .get("/:id/versions", async (c) => {
    const row = await owned(c.req.param("id"), c.var.userId);
    if (!row) return c.json({ error: "not found" }, 404);
    const rows = await db
      .select({ id: cvVersions.id, reason: cvVersions.reason, createdAt: cvVersions.createdAt })
      .from(cvVersions)
      .where(eq(cvVersions.cvId, row.id))
      .orderBy(desc(cvVersions.createdAt));
    return c.json(rows);
  })

  .post("/:id/versions/:versionId/restore", async (c) => {
    const row = await owned(c.req.param("id"), c.var.userId);
    const versionId = c.req.param("versionId");
    if (!row || !isUuid(versionId)) return c.json({ error: "not found" }, 404);
    const [version] = await db
      .select()
      .from(cvVersions)
      .where(and(eq(cvVersions.id, versionId), eq(cvVersions.cvId, row.id)));
    if (!version) return c.json({ error: "not found" }, 404);
    const updated = await db.transaction(async (tx) => {
      await tx.insert(cvVersions).values({ cvId: row.id, doc: row.doc, reason: "restore" });
      const [u] = await tx
        .update(cvs)
        .set({ doc: version.doc, updatedAt: new Date() })
        .where(eq(cvs.id, row.id))
        .returning();
      return u as Row;
    });
    return c.json(dto(updated));
  })

  // The PDF of what is on screen, unsaved edits included. The body is sanitised like a save.
  .post("/:id/pdf", async (c) => {
    const row = await owned(c.req.param("id"), c.var.userId);
    if (!row) return c.json({ error: "not found" }, 404);
    const parsed = CvPatchable.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success) return c.json({ error: "invalid", issues: parsed.error.issues }, 400);
    const pdf = await htmlToPdf(renderCv(sanitizeDoc(parsed.data.doc), parsed.data.title));
    return pdfResponse(c, pdf, `inline; filename="preview.pdf"`);
  })

  .get("/:id/pdf", async (c) => {
    const row = await owned(c.req.param("id"), c.var.userId);
    if (!row) return c.json({ error: "not found" }, 404);
    const pdf = await htmlToPdf(renderCv(row.doc, row.title));
    const name = row.title.replace(/[^\w.-]+/g, "_") || "cv";
    return pdfResponse(c, pdf, `attachment; filename="${name}.pdf"`);
  });
