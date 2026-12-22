import type { Browser } from "playwright";

// ponytail: one shared Chromium, a page per request. Move to a job queue or a
// separate PDF service if concurrent exports start to queue up.
let browser: Promise<Browser> | undefined;

export async function htmlToPdf(html: string): Promise<Uint8Array> {
  browser ??= import("playwright").then((p) => p.chromium.launch());
  const page = await (await browser).newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({ format: "A4", printBackground: true });
  } finally {
    await page.close();
  }
}
