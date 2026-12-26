import { PDFDocument } from "@cantoo/pdf-lib";
import { CV_FILE_NAME, type CvDoc, parseCvFile } from "@cv/schema";

/** Why a file cannot be imported, in words for the person who picked it. */
export class CvPdfError extends Error {
  // Told apart by name, so that catching it does not load this module and the PDF library with it.
  override name = "CvPdfError";
}

const MAX_BYTES = 5 * 1024 * 1024;
const WRONG_FORMAT =
  "The CV data in this PDF doesn't match the expected format, so it can't be imported.";

/** The CV inside a PDF exported from this app. The file is read here and never uploaded. */
export async function readCvPdf(file: File): Promise<{ title: string; doc: CvDoc }> {
  if ((await file.slice(0, 5).text()) !== "%PDF-") throw new CvPdfError("Choose a PDF file.");
  if (file.size > MAX_BYTES) {
    throw new CvPdfError("That file is too large to be a CV exported from this app.");
  }

  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    // Loading is lenient; counting the pages is what fails on a broken file.
    pdf.getPageCount();
  } catch {
    throw new CvPdfError("This file can't be opened. It may be damaged or password-protected.");
  }
  let data: Uint8Array | undefined;
  try {
    data = pdf.getAttachments().find((a) => a.name === CV_FILE_NAME)?.data;
  } catch {
    // Some other file's attachment that the library cannot read. Not one of ours.
  }
  if (!data) {
    throw new CvPdfError(
      "This PDF has no CV data. Only PDFs exported from this app since import was added can be imported, if no other tool re-saved them.",
    );
  }

  const cv = parseCvFile(new TextDecoder().decode(data));
  if (cv.ok) return { title: cv.title, doc: cv.doc };
  throw new CvPdfError(
    cv.reason === "newer"
      ? "This PDF was exported by a newer version of the app. Reload the page and try again."
      : WRONG_FORMAT,
  );
}
