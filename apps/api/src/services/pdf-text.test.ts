// What a parser reads from an exported PDF, in the order the file holds it. Screening systems read the
// text, not the page, so every template must give it whole and in order.
import { existsSync } from "node:fs";
import { FONTS, pageFooter, renderCv, type Template, templates } from "@cv/render";
import { type CvDoc, sampleDoc } from "@cv/schema";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { expect, test } from "vitest";
import { htmlToPdf } from "./pdf.ts";

// Skipped where Chromium is missing, but never in CI: there it must run.
const { chromium } = await import("playwright");
const skip = !existsSync(chromium.executablePath()) && !process.env.CI;
const TIMEOUT = 180_000;

const PIXEL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=";

/** The PDF's text in file order: lower case, one space between words. */
async function read(doc: CvDoc): Promise<string> {
  const bytes = await htmlToPdf(renderCv(doc), pageFooter(doc));
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  const pdf = await task.promise;
  let out = "";
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    for (const i of items) if ("str" in i) out += i.str + (i.hasEOL ? "\n" : "");
    out += "\n";
  }
  await task.destroy();
  return out.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The first of `parts` that does not follow the ones before it, or null when all are in order. */
function outOfOrder(text: string, parts: string[]): string | null {
  let at = 0;
  for (const p of parts) {
    const i = text.indexOf(p, at);
    if (i < 0) return p;
    at = i + p.length;
  }
  return null;
}

const CONTACT = ["jordan@example.com", "+1 555 010 4477", "lisbon", "example.com/jordan"];
/** Title, dates, organisation and the start of the description. */
const ENTRIES = [
  ["senior product designer", "2022 – present", "northwind apps", "led the redesign"],
  ["product designer", "2019 – 2022", "contoso studio", "designed booking"],
  ["junior designer", "2017 – 2019", "fabrikam", "produced marketing"],
] as const;
const DEGREE = ["ba communication design", "2013 – 2017", "example university"];
const SKILLS = [
  "figma",
  "user research",
  "prototyping",
  "design systems",
  "html & css",
  "workshop facilitation",
];

/** The headings and bodies in the order this template writes them; templates that place sections
 * write their side column before the main one. */
function sectionOrder(template?: Template): string[] {
  const summary = ["summary", "with six years"];
  const experience = ["experience", ...ENTRIES.map(([, , , body]) => body)];
  if (!template?.sidebar) return [...summary, ...experience, "education"];
  const aside = ["education", "skills"];
  const summaryFirst = template.sidebar.includes("summary") || template.header?.includes("summary");
  return summaryFirst
    ? [...summary, ...aside, ...experience]
    : [...aside, ...summary, ...experience];
}

function check(text: string, label: string, template?: Template, name = "jordan lee") {
  const soft = (value: unknown, what: string) => expect.soft(value, `${label}: ${what}`);
  soft(text.slice(0, name.length), "name is read first").toBe(name);

  const profile = [name, "product designer", ...CONTACT];
  soft(outOfOrder(text, profile), "profile order").toBeNull();
  const firstHeading = Math.min(text.indexOf("summary"), text.indexOf("skills"));
  soft(text.indexOf("example.com/jordan") < firstHeading, "profile before sections").toBe(true);

  soft(outOfOrder(text, sectionOrder(template)), "section order").toBeNull();
  // A template may put the dates above the title or the organisation above the dates, so those three
  // may come in any order, but all between the entry before and this entry's description.
  let at = text.indexOf("experience");
  for (const [title, dates, org, body] of ENTRIES) {
    const end = text.indexOf(body, at);
    const head = text.slice(at, end);
    soft(
      [title, dates, org].filter((p) => !head.includes(p)),
      `head of ${title}`,
    ).toEqual([]);
    at = end + body.length;
  }
  const from = text.indexOf("education");
  const next = text.indexOf("skills", from);
  const degree = text.slice(from, next < 0 ? undefined : next);
  soft(
    DEGREE.filter((p) => !degree.includes(p)),
    "degree under its heading",
  ).toEqual([]);

  soft(outOfOrder(text, ["skills", ...SKILLS]), "skills order").toBeNull();
  const start = text.indexOf("skills");
  const end = text.indexOf("workshop facilitation", start);
  const apart = end < text.indexOf("summary") || start > text.indexOf("example university");
  soft(apart, "skills do not interrupt another section").toBe(true);
}

/** pdf.js adds no space when text jumps back along a line, which glues one part onto the next. */
function checkGaps(text: string, label: string) {
  for (const [title, dates, org] of ENTRIES)
    expect
      .soft(
        [title + dates, dates + title, dates + org].filter((glued) => text.includes(glued)),
        `${label}: a space between the parts of an entry`,
      )
      .toEqual([]);
}

function doc(template: string, edit: (d: CvDoc) => void = () => {}): CvDoc {
  const d = { ...sampleDoc(), template };
  edit(d);
  return d;
}

const setName = (d: CvDoc, name: string) => {
  const p = d.sections.profile;
  if (p?.type === "profile") p.fullName = name;
};

test.skipIf(skip)(
  "every template is read whole and in order",
  async () => {
    for (const t of templates) {
      const text = await read(doc(t.id));
      check(text, t.id, t);
      expect.soft(text, `${t.id}: no skill marks in the text`).not.toMatch(/[●○]/);
      if (t.sidebar) {
        const from = text.indexOf("skills");
        const names = text.slice(from, text.indexOf("workshop facilitation", from));
        expect.soft(names, `${t.id}: bullets are drawn, not typed`).not.toContain("•");
        checkGaps(text, t.id);
      }
      if (t.skills === "rings") {
        // Skills close Tide's text, so nothing may trail the last name.
        const tail = text.slice(-`skills ${SKILLS.join(" ")}`.length);
        expect
          .soft(tail, `${t.id}: only skill names, no levels`)
          .toBe(`skills ${SKILLS.join(" ")}`);
      }
    }
  },
  TIMEOUT,
);

test.skipIf(skip)(
  "a photo does not change the order",
  async () => {
    for (const t of templates) {
      const withPhoto = doc(t.id, (d) => {
        const p = d.sections.profile;
        if (p?.type === "profile") p.photo = PIXEL;
      });
      check(await read(withPhoto), `${t.id} with photo`, t);
    }
  },
  TIMEOUT,
);

test.skipIf(skip)(
  "every offered font keeps words whole",
  async () => {
    for (const template of ["classic", "executive"]) {
      for (const f of FONTS) {
        const styled = doc(template, (d) => {
          d.style = { ...d.style, font: f.value, headerFont: f.value };
        });
        check(await read(styled), `${template} in ${f.label}`);
      }
    }
  },
  TIMEOUT,
);

test.skipIf(skip)(
  "accented names, other body sizes and A5 read the same",
  async () => {
    for (const template of ["classic", "executive", "split"]) {
      const named = doc(template, (d) => setName(d, "José Martínez Núñez"));
      check(await read(named), `${template} accented`, undefined, "josé martínez núñez");
      for (const style of [{ fontSize: 10 }, { fontSize: 18 }, { pageSize: "a5" as const }]) {
        const styled = doc(template, (d) => {
          d.style = { ...d.style, ...style };
        });
        check(await read(styled), `${template} ${JSON.stringify(style)}`);
      }
    }
  },
  TIMEOUT,
);

test.skipIf(skip)(
  "the parts of an entry stay apart at other body sizes",
  async () => {
    for (const t of templates.filter((t) => t.sidebar))
      for (const fontSize of [10, 18]) {
        const styled = doc(t.id, (d) => {
          d.style = { ...d.style, fontSize };
        });
        checkGaps(await read(styled), `${t.id} at ${fontSize}px`);
      }
  },
  TIMEOUT,
);

test.skipIf(skip)(
  "page numbers are read after the page, never before the name",
  async () => {
    for (const t of templates) {
      const numbered = doc(t.id, (d) => {
        d.style = { ...d.style, pageNumbers: true };
      });
      const text = await read(numbered);
      check(text, `${t.id} numbered`, t);
      expect.soft(text.endsWith(" 1"), `${t.id}: number comes last`).toBe(true);
    }
  },
  TIMEOUT,
);

test.skipIf(skip)(
  "a CV of several pages keeps its entries in order",
  async () => {
    for (const t of templates) {
      const long = doc(t.id);
      const exp = long.sections.experience;
      if (exp?.type !== "dated") throw new Error("sample doc changed");
      const base = exp.items;
      exp.items = Array.from({ length: 12 }, (_, i) => ({
        ...(base[i % base.length] as (typeof base)[number]),
        id: `role${i + 1}`,
        title: `Role ${i + 1}`,
      }));
      const expected = exp.items.flatMap((_, i) => [`role ${i + 1}`, ENTRIES[i % 3]?.[3] ?? ""]);
      const text = await read(long);
      // A side column written first must be whole before Experience starts, on any number of pages.
      const order = t.sidebar
        ? [DEGREE[0] as string, ...SKILLS, "experience", ...expected]
        : [...expected, "education", DEGREE[0] as string];
      expect.soft(outOfOrder(text, order), t.id).toBeNull();
    }
  },
  TIMEOUT,
);
