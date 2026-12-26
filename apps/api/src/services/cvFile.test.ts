import { existsSync } from "node:fs";
import { PDFDocument } from "@cantoo/pdf-lib";
import { renderCv } from "@cv/render";
import { CV_FILE_NAME, type DatedItem, parseCvFile, sampleDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { attachCv } from "./cvFile.ts";
import { htmlToPdf } from "./pdf.ts";

const { chromium } = await import("playwright");
const hasChromium = existsSync(chromium.executablePath());

async function attached(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  const file = pdf.getAttachments().find((a) => a.name === CV_FILE_NAME);
  return parseCvFile(new TextDecoder().decode(file?.data));
}

test("the CV read from the PDF is the one attached, in any script", async () => {
  const doc = sampleDoc();
  doc.sections.summary = { type: "text", label: "Résumé", html: "<p>Zoë, 履歴書, € 🚀</p>" };
  const blank = await PDFDocument.create();
  blank.addPage();
  const out = await attachCv(await blank.save(), "Zoë's CV", doc);
  expect(await attached(out)).toEqual({ ok: true, title: "Zoë's CV", doc });
});

test.skipIf(!hasChromium)(
  "attaching keeps every page and link of a long CV",
  async () => {
    const doc = sampleDoc();
    const experience = doc.sections.experience;
    if (experience?.type !== "dated") throw new Error("the sample has no experience");
    const first = experience.items[0] as DatedItem;
    experience.items = Array.from({ length: 30 }, (_, n) => ({ ...first, id: `e${n}` }));
    const before = await htmlToPdf(renderCv(doc));
    const pages = async (bytes: Uint8Array) =>
      (await PDFDocument.load(bytes)).getPages().map((p) => p.node.Annots()?.size() ?? 0);
    const annotations = await pages(before);
    expect(annotations.length).toBeGreaterThan(1);
    expect(annotations.some((n) => n > 0)).toBe(true);
    expect(await pages(await attachCv(before, "Long", doc))).toEqual(annotations);
  },
  30_000,
);
