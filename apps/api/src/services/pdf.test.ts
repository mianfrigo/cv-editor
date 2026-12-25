import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { renderCv } from "@cv/render";
import { starterDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { htmlToPdf, PdfBusyError } from "./pdf.ts";

// Needs Playwright's Chromium (pnpm exec playwright install chromium); skipped where it is missing.
const { chromium } = await import("playwright");
const hasChromium = existsSync(chromium.executablePath());

test.skipIf(!hasChromium)("renders a PDF", async () => {
  const pdf = await htmlToPdf(renderCv(starterDoc(), "t"));
  expect(Buffer.from(pdf.slice(0, 4)).toString()).toBe("%PDF");
});

test.skipIf(!hasChromium)(
  "the page cannot reach other hosts or run scripts",
  async () => {
    const hits: string[] = [];
    const server = createServer((req, res) => {
      hits.push(req.url ?? "");
      res.end("secret");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as { port: number };
    const html = `<!doctype html><body><iframe src="http://127.0.0.1:${port}/frame"></iframe>
    <img src="http://127.0.0.1:${port}/img"><script>fetch("http://127.0.0.1:${port}/script")</script>`;
    try {
      await htmlToPdf(html);
    } finally {
      server.close();
    }
    expect(hits).toEqual([]);
  },
  30_000,
);

test.skipIf(!hasChromium)(
  "sheds load when too many exports pile up",
  async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 16 }, () => htmlToPdf("<p>x</p>")),
    );
    const busy = results.filter((r) => r.status === "rejected" && r.reason instanceof PdfBusyError);
    expect(busy.length).toBeGreaterThan(0);
    expect(results.filter((r) => r.status === "fulfilled").length).toBeGreaterThan(0);
  },
  60_000,
);
