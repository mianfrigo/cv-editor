import { PDFDocument } from "@cantoo/pdf-lib";
import { CV_FILE_NAME, type CvDoc, cvFile } from "@cv/schema";

/** The PDF with the CV attached to it, which is what lets the app import it again. */
export async function attachCv(pdf: Uint8Array, title: string, doc: CvDoc): Promise<Uint8Array> {
  const file = await PDFDocument.load(pdf, { updateMetadata: false });
  await file.attach(new TextEncoder().encode(cvFile(title, doc)), CV_FILE_NAME, {
    mimeType: "application/json",
  });
  return file.save();
}
