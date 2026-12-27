import { cvs, cvVersions, db } from "@cv/db";
import { pageFooter, renderCv } from "@cv/render";
import { CvDoc, CvPatchable, mergePatch, starterDoc } from "@cv/schema";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import { createFactory } from "hono/factory";
import { z } from "zod";
import { type AuthEnv, requireUser } from "../middleware/auth.ts";
import { attachCv } from "../services/cvFile.ts";
import { htmlToPdf, PdfBusyError } from "../services/pdf.ts";
import { sanitizeDoc } from "../services/sanitize.ts";

const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;
const MAX_CVS = 20;
const MAX_VERSIONS = 50;

type Row = typeof cvs.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Keeps a copy of the document, dropping the oldest copies over the limit. */
async function snapshot(tx: Tx, row: Row, reason: "autosave" | "restore") {
  await tx.insert(cvVersions).values({ cvId: row.id, doc: row.doc, reason });
  const older = tx
    .select({ id: cvVersions.id })
    .from(cvVersions)
    .where(eq(cvVersions.cvId, row.id))
    .orderBy(desc(cvVersions.createdAt))
    .offset(MAX_VERSIONS);
  await tx.delete(cvVersions).where(inArray(cvVersions.id, older));
}
const dto = (r: Row) => ({ id: r.id, title: r.title, doc: r.doc, updatedAt: r.updatedAt });

function owned(id: string, userId: string) {
  return db
    .select()
    .from(cvs)
    .where(and(eq(cvs.id, id), eq(cvs.userId, userId)))
    .then((r) => r[0]);
}

export const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** The account details a new CV starts with. */
function ownerOf({ email, profile: p }: AuthEnv["Variables"]) {
  return {
    fullName: `${p.firstName} ${p.lastName}`.trim(),
    headline: p.headline,
    email,
    phone: p.phone,
    location: [p.city || p.state, p.country].filter(Boolean).join(", "),
    photo: p.photo ?? undefined,
  };
}

// Accounts with an export running. One each, so no account can fill the shared PDF queue.
const exporting = new Set<string>();

// Validating the path is also what gives the handler typed params.
const cvParam = z.object({ id: z.string() });
const versionParam = cvParam.extend({ versionId: z.string() });

const { defineHandler } = createFactory<AuthEnv>();

export const cvRoutes = new Hono<AuthEnv>()
  .use(requireUser)
  .use("/:id/*", async (c, next) => {
    if (!isUuid(c.req.param("id") ?? "")) return c.json({ error: "not found" }, 404);
    await next();
  })

  .get(
    "/",
    defineHandler(async (c) => {
      const rows = await db
        .select({ id: cvs.id, title: cvs.title, doc: cvs.doc, updatedAt: cvs.updatedAt })
        .from(cvs)
        .where(eq(cvs.userId, c.var.userId))
        .orderBy(desc(cvs.updatedAt));
      return c.json(rows);
    }),
  )

  .post(
    "/",
    defineHandler(async (c) => {
      const body = (await c.req.json().catch(() => ({}))) as { title?: unknown; doc?: unknown };
      const title =
        typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Untitled CV";
      // An imported CV arrives with its document, which is checked and cleaned like a save.
      const imported = body.doc === undefined ? undefined : CvDoc.safeParse(body.doc);
      if (imported && !imported.success) {
        return c.json({ error: "invalid", issues: imported.error.issues }, 400);
      }
      const row = await db.transaction(async (tx) => {
        // Simultaneous requests from one account take turns, so they cannot all pass the count.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${c.var.userId}))`);
        const [owns] = await tx
          .select({ n: count() })
          .from(cvs)
          .where(eq(cvs.userId, c.var.userId));
        if ((owns?.n ?? 0) >= MAX_CVS) return undefined;
        const [made] = await tx
          .insert(cvs)
          .values({
            userId: c.var.userId,
            title: title.slice(0, 200),
            doc: imported ? sanitizeDoc(imported.data) : starterDoc(ownerOf(c.var)),
          })
          .returning();
        return made as Row;
      });
      return row ? c.json(dto(row), 201) : c.json({ error: "limit" }, 409);
    }),
  )

  .get(
    "/:id",
    defineHandler({ param: cvParam })(async (c, { param }) => {
      const row = await owned(param.id, c.var.userId);
      return row ? c.json(dto(row)) : c.json({ error: "not found" }, 404);
    }),
  )

  // JSON merge patch (RFC 7386) on { title, doc }.
  .patch(
    "/:id",
    defineHandler({ param: cvParam })(async (c, { param }) => {
      const row = await owned(param.id, c.var.userId);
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
          await snapshot(tx, row, "autosave");
        }
        const [u] = await tx
          .update(cvs)
          .set({
            title: parsed.data.title,
            doc: sanitizeDoc(parsed.data.doc),
            updatedAt: new Date(),
          })
          .where(eq(cvs.id, row.id))
          .returning();
        return u as Row;
      });
      return c.json(dto(updated));
    }),
  )

  .delete(
    "/:id",
    defineHandler({ param: cvParam })(async (c, { param }) => {
      await db.delete(cvs).where(and(eq(cvs.id, param.id), eq(cvs.userId, c.var.userId)));
      return c.body(null, 204);
    }),
  )

  .get(
    "/:id/versions",
    defineHandler({ param: cvParam })(async (c, { param }) => {
      const row = await owned(param.id, c.var.userId);
      if (!row) return c.json({ error: "not found" }, 404);
      const rows = await db
        .select({ id: cvVersions.id, reason: cvVersions.reason, createdAt: cvVersions.createdAt })
        .from(cvVersions)
        .where(eq(cvVersions.cvId, row.id))
        .orderBy(desc(cvVersions.createdAt));
      return c.json(rows);
    }),
  )

  .post(
    "/:id/versions/:versionId/restore",
    defineHandler({ param: versionParam })(async (c, { param }) => {
      const row = await owned(param.id, c.var.userId);
      const versionId = param.versionId;
      if (!row || !isUuid(versionId)) return c.json({ error: "not found" }, 404);
      const [version] = await db
        .select()
        .from(cvVersions)
        .where(and(eq(cvVersions.id, versionId), eq(cvVersions.cvId, row.id)));
      if (!version) return c.json({ error: "not found" }, 404);
      const updated = await db.transaction(async (tx) => {
        await snapshot(tx, row, "restore");
        const [u] = await tx
          .update(cvs)
          .set({ doc: sanitizeDoc(version.doc), updatedAt: new Date() })
          .where(eq(cvs.id, row.id))
          .returning();
        return u as Row;
      });
      return c.json(dto(updated));
    }),
  )

  // The PDF of what is on screen, unsaved edits included. The body is sanitised like a save.
  .post(
    "/:id/pdf",
    defineHandler({ param: cvParam })(async (c, { param }) => {
      const row = await owned(param.id, c.var.userId);
      if (!row) return c.json({ error: "not found" }, 404);
      const { userId } = c.var;
      const busy = () => c.json({ error: "busy" }, 503, { "Retry-After": "5" });
      if (exporting.has(userId)) return busy();
      exporting.add(userId);
      try {
        const parsed = CvPatchable.safeParse(await c.req.json().catch(() => undefined));
        if (!parsed.success) return c.json({ error: "invalid", issues: parsed.error.issues }, 400);
        const doc = sanitizeDoc(parsed.data.doc);
        try {
          const printed = await htmlToPdf(renderCv(doc, parsed.data.title), pageFooter(doc));
          const pdf = await attachCv(printed, parsed.data.title, doc);
          return c.body(new Uint8Array(pdf), 200, {
            "Content-Type": "application/pdf",
            "Content-Disposition": `inline; filename="preview.pdf"`,
          });
        } catch (e) {
          if (e instanceof PdfBusyError) return busy();
          throw e;
        }
      } finally {
        exporting.delete(userId);
      }
    }),
  );
