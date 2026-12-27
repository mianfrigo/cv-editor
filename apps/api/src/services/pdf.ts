import type { Browser } from "playwright";

// ponytail: one shared Chromium, a fresh context per request, a small in-process queue. Move to a
// job queue or a separate PDF service if exports outgrow one machine.
const MAX_CONCURRENT = 3;
const MAX_QUEUED = 10;
const TIMEOUT_MS = 30_000;
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

// What Chromium needs from the environment. The rest, the API's keys included, stays here.
const BROWSER_ENV = new Set(
  (
    "PATH HOME TMPDIR TEMP TMP LANG LC_ALL FONTCONFIG_FILE FONTCONFIG_PATH " +
    "XDG_CACHE_HOME XDG_CONFIG_HOME SYSTEMROOT WINDIR LOCALAPPDATA USERPROFILE"
  ).split(" "),
);
const browserEnv = () =>
  Object.fromEntries(
    Object.entries(process.env).flatMap(([name, value]) =>
      value !== undefined && BROWSER_ENV.has(name.toUpperCase()) ? [[name, value]] : [],
    ),
  );

/** Too many exports are running or waiting; try again shortly. */
export class PdfBusyError extends Error {}

let browser: Promise<Browser> | undefined;
let running = 0;
const waiting: (() => void)[] = [];

function getBrowser() {
  browser ??= import("playwright")
    .then((p) =>
      p.chromium.launch({
        // The page is built from user content. Linux needs user namespaces and a non-root user.
        chromiumSandbox: process.env.PDF_SANDBOX !== "off",
        env: browserEnv(),
        // Linux otherwise rounds letter widths, and letter-spaced words split in the PDF's text.
        args: ["--font-render-hinting=none"],
      }),
    )
    .then((b) => {
      b.on("disconnected", () => {
        browser = undefined;
      });
      return b;
    })
    .catch((e) => {
      browser = undefined; // do not cache a failed launch
      throw e;
    });
  return browser;
}

async function acquire() {
  if (running < MAX_CONCURRENT) {
    running++;
    return;
  }
  if (waiting.length >= MAX_QUEUED) throw new PdfBusyError("too many PDF exports");
  await new Promise<void>((resolve) => waiting.push(resolve)); // the slot is handed over
}

function release() {
  const next = waiting.shift();
  if (next) next();
  else running--;
}

/**
 * Renders HTML to a PDF. The HTML comes from user content, so the page is locked down: no scripts,
 * and no network except the Google Fonts hosts, which keeps it from reaching internal services.
 */
export async function htmlToPdf(html: string, footer?: string): Promise<Uint8Array> {
  await acquire();
  try {
    const context = await (await getBrowser()).newContext({ javaScriptEnabled: false });
    // Closing the context cancels whatever the page is still doing.
    const timer = setTimeout(() => void context.close().catch(() => {}), TIMEOUT_MS);
    try {
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        const ok =
          url.protocol === "data:" ||
          url.protocol === "about:" ||
          (url.protocol === "https:" && FONT_HOSTS.has(url.hostname));
        return ok ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      await page.setContent(html, { waitUntil: "load" });
      // Web fonts load lazily; wait for them, but never hang the export if the font host is slow.
      await Promise.race([page.waitForLoadState("networkidle"), page.waitForTimeout(5000)]);
      return await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        // Chromium writes the footer after the page's content. An empty header stops its default one.
        ...(footer && {
          displayHeaderFooter: true,
          headerTemplate: "<span></span>",
          footerTemplate: footer,
        }),
      });
    } finally {
      clearTimeout(timer);
      await context.close().catch(() => {});
    }
  } finally {
    release();
  }
}
