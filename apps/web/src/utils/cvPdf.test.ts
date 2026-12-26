import { PDFDocument, PDFName, PDFString } from "@cantoo/pdf-lib";
import { CV_FILE_NAME, cvFile, sampleDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { readCvPdf } from "./cvPdf.ts";

async function pdfFile(data?: string) {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  if (data !== undefined) await pdf.attach(new TextEncoder().encode(data), CV_FILE_NAME);
  return new File([new Uint8Array(await pdf.save())], "cv.pdf", { type: "application/pdf" });
}

/** A valid PDF whose attachment has no Params entry, which the format does not require. */
async function otherAppsPdf() {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const { context, catalog } = pdf;
  const file = context.register(context.stream("<invoice/>", { Type: "EmbeddedFile" }));
  const name = PDFString.of("invoice.xml");
  const spec = context.register(context.obj({ Type: "Filespec", F: name, EF: { F: file } }));
  catalog.set(PDFName.of("Names"), context.obj({ EmbeddedFiles: { Names: [name, spec] } }));
  return new File([new Uint8Array(await pdf.save())], "cv.pdf", { type: "application/pdf" });
}

test("a PDF with attachments of its own has no CV data, rather than being damaged", async () => {
  await expect(readCvPdf(await otherAppsPdf())).rejects.toThrow("This PDF has no CV data.");
});

test("reads the CV out of an exported PDF", async () => {
  const file = await pdfFile(cvFile("Mine", sampleDoc()));
  expect(await readCvPdf(file)).toEqual({ title: "Mine", doc: sampleDoc() });
});

const text = (...parts: (string | Uint8Array<ArrayBuffer>)[]) => new File(parts, "cv.pdf");

test.each([
  ["a file that is not a PDF", async () => text("hello"), "Choose a PDF file."],
  [
    "a file over 5 MB",
    async () => text("%PDF-", new Uint8Array(5 * 1024 * 1024)),
    "That file is too large to be a CV exported from this app.",
  ],
  [
    "a damaged PDF",
    async () => text("%PDF-1.7\nbroken"),
    "This file can't be opened. It may be damaged or password-protected.",
  ],
  [
    "a PDF from somewhere else",
    () => pdfFile(),
    "This PDF has no CV data. Only PDFs exported from this app since import was added can be imported, if no other tool re-saved them.",
  ],
  [
    "data in another shape",
    () => pdfFile("{}"),
    "The CV data in this PDF doesn't match the expected format, so it can't be imported.",
  ],
  [
    "data from a newer version",
    () => pdfFile(JSON.stringify({ app: "cv-editor", version: 2 })),
    "This PDF was exported by a newer version of the app. Reload the page and try again.",
  ],
])("refuses %s", async (_, make, message) => {
  await expect(readCvPdf(await make())).rejects.toThrow(message);
});
