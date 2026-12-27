// Templates that place sections are drawn with real text in a real browser: nothing may overlap,
// leave the page or spill out of its column, whatever the CV holds.
import { existsSync } from "node:fs";
import { renderCv, templates } from "@cv/render";
import { type CvDoc, PAGE_SIZES, sampleDoc } from "@cv/schema";
import { expect, test } from "vitest";

// Skipped where Chromium is missing, but never in CI: there it must run.
const { chromium } = await import("playwright");
const skip = !existsSync(chromium.executablePath()) && !process.env.CI;
const TIMEOUT = 180_000;

const PIXEL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=";

type Profile = Extract<CvDoc["sections"][string], { type: "profile" }>;
const profile = (d: CvDoc) => d.sections.profile as Profile;

const VARIANTS: Record<string, (d: CvDoc) => void> = {
  sample: () => {},
  photo: (d) => {
    profile(d).photo = PIXEL;
  },
  bare: (d) => {
    const gone = ["skills", "education"];
    d.layout.main = d.layout.main.filter((k) => !gone.includes(k));
    d.layout.side = d.layout.side.filter((k) => !gone.includes(k));
  },
  "long name": (d) => {
    profile(d).fullName = "Maria Fernanda de la Cruz Rodríguez-Villanueva";
    profile(d).photo = PIXEL;
  },
  "long email": (d) => {
    profile(d).email = "maria.fernanda.rodriguez.villanueva@example-company.com";
  },
  "18px": (d) => {
    d.style = { ...d.style, fontSize: 18 };
  },
  "long title and dates": (d) => {
    d.style = { ...d.style, fontSize: 18 };
    const exp = d.sections.experience;
    if (exp?.type !== "dated" || !exp.items[0]) throw new Error("sample doc changed");
    exp.items[0].title = "Kommunikationswissenschaftlerin";
    exp.items[0].start = "September 2019";
    exp.items[0].end = "December 2022";
  },
  a5: (d) => {
    d.style = { ...d.style, pageSize: "a5" };
  },
  letter: (d) => {
    d.style = { ...d.style, pageSize: "letter" };
  },
};

/** The texts that collide, leave the sheet or are wider than their own box. Runs in the page. */
const MEASURE = `(() => {
  const found = [
    ...document.querySelectorAll("h1, h2, .headline, .contact li, .item-head > span, .org, .rich p, .skills li"),
  ]
    .filter((el) => el.textContent.trim())
    .map((el) => ({ el, r: el.getBoundingClientRect(), name: el.textContent.slice(0, 30) }))
    .filter(({ r }) => r.width > 0 && r.height > 0);
  const sheet = document.querySelector(".page").getBoundingClientRect();
  const overlaps = [];
  for (const [i, a] of found.entries())
    for (const b of found.slice(i + 1)) {
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 1 && y > 1) overlaps.push(a.name + " / " + b.name);
    }
  return {
    overlaps,
    outside: found
      .filter(({ r }) => r.left < sheet.left - 1 || r.right > sheet.right + 1)
      .map((f) => f.name),
    spilled: found
      .filter(({ el }) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
      .map((f) => f.name),
  };
})()`;

type Measured = { overlaps: string[]; outside: string[]; spilled: string[] };

test.skipIf(skip)(
  "templates that place sections keep every text on the page and clear of the others",
  async () => {
    const placed = templates.filter((t) => t.sidebar);
    expect(placed.length).toBeGreaterThan(0);
    const browser = await chromium.launch({
      chromiumSandbox: true,
      args: ["--font-render-hinting=none"],
    });
    try {
      const page = await browser.newPage();
      for (const t of placed) {
        for (const [variant, edit] of Object.entries(VARIANTS)) {
          const d = { ...sampleDoc(), template: t.id };
          edit(d);
          const paper = PAGE_SIZES[d.style?.pageSize ?? "a4"];
          await page.setViewportSize({ width: Math.ceil((paper.w * 96) / 25.4), height: 1200 });
          await page.setContent(renderCv(d), { waitUntil: "load" });
          await page.evaluate("document.fonts.ready");
          const { overlaps, outside, spilled } = await page.evaluate<Measured>(MEASURE);
          const label = `${t.id}, ${variant}`;
          expect.soft(overlaps, `${label}: boxes overlap`).toEqual([]);
          expect.soft(outside, `${label}: text off the page`).toEqual([]);
          expect.soft(spilled, `${label}: text wider than its box`).toEqual([]);
        }
      }
    } finally {
      await browser.close();
    }
  },
  TIMEOUT,
);
