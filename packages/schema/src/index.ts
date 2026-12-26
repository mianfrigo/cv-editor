import { z } from "zod";

export { diffPatch, mergePatch } from "./merge-patch.ts";

const id = z.string().min(1).max(64);

export const MAX_SECTIONS = 50;
/** Of the document as JSON. A full CV with a photo is well under this. */
const MAX_DOC_CHARS = 500_000;
const short = z.string().max(200);
const html = z.string().max(20_000);

/** A small photo stored inside the CV as a data URL (the editor resizes it to about 400 px). */
export const PHOTO_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const photo = z.string().max(200_000).regex(PHOTO_PATTERN);

export const ProfileSection = z.object({
  type: z.literal("profile"),
  fullName: short,
  headline: short,
  email: short,
  phone: short,
  location: short,
  links: z.array(short).max(10),
  photo: photo.optional(),
});

export const TextSection = z.object({
  type: z.literal("text"),
  label: short,
  html,
});

export const DatedItem = z.object({
  id,
  title: short,
  org: short,
  /** Where the organisation name links to: a web address, with or without https://. */
  orgUrl: z.string().max(300).optional(),
  start: short,
  end: short,
  html,
});

export const DatedSection = z.object({
  type: z.literal("dated"),
  label: short,
  items: z.array(DatedItem).max(50),
});

export const SkillItem = z.object({
  id,
  name: short,
  level: z.number().int().min(0).max(5),
});

export const SkillsSection = z.object({
  type: z.literal("skills"),
  label: short,
  items: z.array(SkillItem).max(100),
});

export const Section = z.discriminatedUnion("type", [
  ProfileSection,
  TextSection,
  DatedSection,
  SkillsSection,
]);

/** A CSS font-family stack: names, commas and quotes only, so it cannot break out of a <style> block. */
export const FONT_PATTERN = /^[\w ,'-]+$/;
const fontStack = z.string().max(100).regex(FONT_PATTERN);

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/**
 * Paper sizes in mm. `scale` shrinks the whole layout on small paper (A5 is a quarter of an A4
 * sheet, so the A4-designed columns and photos are scaled down to fit).
 */
export const PAGE_SIZES = {
  a4: { label: "A4", w: 210, h: 297, scale: 1 },
  a5: { label: "A5", w: 148, h: 210, scale: 0.8 },
  letter: { label: "Letter", w: 215.9, h: 279.4, scale: 1 },
  legal: { label: "Legal", w: 215.9, h: 355.6, scale: 1 },
} as const;
export type PageSize = keyof typeof PAGE_SIZES;
export const PAGE_SIZE_IDS = Object.keys(PAGE_SIZES) as [PageSize, ...PageSize[]];

export const StyleTokens = z.object({
  accent: color,
  text: color,
  background: color,
  font: fontStack,
  /** Font for the name and section titles. Falls back to `font`. */
  headerFont: fontStack.optional(),
  /** Supporting colour: sidebars, panels, dates. Each template decides where it shows. */
  secondary: color.optional(),
  /** Colour of links in the contact details. */
  link: color.optional(),
  /** Paper size. A4 when absent. */
  pageSize: z.enum(PAGE_SIZE_IDS).optional(),
  /** Number printed pages in the PDF. */
  pageNumbers: z.boolean().optional(),
  /** Body text size in px; headings scale with the page. */
  fontSize: z.number().int().min(10).max(18).optional(),
});

/** Languages a CV can be written in. The code is used for <html lang> and for AI replies. */
export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "pt", name: "Portuguese" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const CvDoc = z
  .object({
    template: z.string().max(50),
    language: z.enum(LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]]).optional(),
    style: StyleTokens.partial(),
    layout: z.object({ main: z.array(id), side: z.array(id) }),
    sections: z
      .record(id, Section)
      .refine((s) => Object.keys(s).length <= MAX_SECTIONS, "too many sections"),
  })
  .refine(
    (d) => [...d.layout.main, ...d.layout.side].every((k) => Object.hasOwn(d.sections, k)),
    "layout lists a section that does not exist",
  )
  // Each entry is drawn once per listing, so a repeated key would multiply the rendered page.
  .refine((d) => {
    const keys = [...d.layout.main, ...d.layout.side];
    return new Set(keys).size === keys.length;
  }, "layout lists a section twice")
  .refine((d) => JSON.stringify(d).length <= MAX_DOC_CHARS, "the CV is too large");

export const CvPatchable = z.object({
  title: z.string().min(1).max(200),
  doc: CvDoc,
});

/** The CV an exported PDF carries, as an attached file with this name. */
export const CV_FILE_NAME = "cv-editor.json";
/**
 * Bump when CvDoc gains a field, or an older deployment drops it without a word. Version 1 files
 * must keep reading after later changes.
 */
export const CV_FILE_VERSION = 1;

const CvFileHeader = z.object({ app: z.literal("cv-editor"), version: z.number().int().min(1) });

/** What goes into that file. Sections in neither column are on no page, so they are left out. */
export function cvFile(title: string, doc: CvDoc): string {
  const listed = new Set([...doc.layout.main, ...doc.layout.side]);
  const sections = Object.fromEntries(Object.entries(doc.sections).filter(([k]) => listed.has(k)));
  const header: z.infer<typeof CvFileHeader> = { app: "cv-editor", version: CV_FILE_VERSION };
  return JSON.stringify({ ...header, title, doc: { ...doc, sections } });
}

export type CvFileResult =
  { ok: true; title: string; doc: CvDoc } | { ok: false; reason: "format" | "newer" };

/** Reads that file. Anyone can write one, so what it holds is checked like any other input. */
export function parseCvFile(text: string, latest = CV_FILE_VERSION): CvFileResult {
  const bad: CvFileResult = { ok: false, reason: "format" };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return bad;
  }
  const header = CvFileHeader.safeParse(data);
  if (!header.success) return bad;
  if (header.data.version > latest) return { ok: false, reason: "newer" };
  const cv = CvPatchable.safeParse(data);
  return cv.success ? { ok: true, ...cv.data } : bad;
}

export type DatedItem = z.infer<typeof DatedItem>;
export type SkillItem = z.infer<typeof SkillItem>;
export type Section = z.infer<typeof Section>;
export type StyleTokens = z.infer<typeof StyleTokens>;
export type CvDoc = z.infer<typeof CvDoc>;

// Postgres text cannot hold a NUL.
const detail = z
  .string()
  .transform((s) => s.replaceAll("\u0000", "").trim())
  .pipe(short);

/** What a user may change about their own account. Role and suspension are deliberately absent. */
export const ProfilePatch = z
  .strictObject({
    firstName: detail,
    lastName: detail,
    headline: detail,
    phone: detail,
    country: detail,
    state: detail,
    city: detail,
    /** null removes it. */
    photo: photo.nullable(),
  })
  .partial();
export type ProfilePatch = z.infer<typeof ProfilePatch>;

const name = detail.pipe(z.string().min(1));

/** What an invited person fills in to finish their account. */
export const ProfileSetup = z.strictObject({
  firstName: name,
  lastName: name,
  headline: detail,
  phone: detail,
  country: detail,
  state: detail,
  city: detail,
});
export type ProfileSetup = z.infer<typeof ProfileSetup>;

export const AI_TASKS = ["summary", "improve", "proofread", "skills"] as const;
export type AiTask = (typeof AI_TASKS)[number];

/** What a new CV takes from the account. Empty values keep the placeholders. */
export type CvOwner = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  photo?: string;
};

export function starterDoc(owner?: CvOwner): CvDoc {
  const fit = (value = "") => value.slice(0, 200);
  return {
    template: "classic",
    style: {},
    layout: { main: ["summary", "experience", "education"], side: ["profile", "skills"] },
    sections: {
      profile: {
        type: "profile",
        fullName: fit(owner?.fullName) || "Your Name",
        headline: fit(owner?.headline) || "Your headline",
        email: fit(owner?.email),
        phone: fit(owner?.phone),
        location: fit(owner?.location),
        links: [],
        ...(owner?.photo && { photo: owner.photo }),
      },
      summary: { type: "text", label: "Summary", html: "<p>A short summary about you.</p>" },
      experience: { type: "dated", label: "Experience", items: [] },
      education: { type: "dated", label: "Education", items: [] },
      skills: { type: "skills", label: "Skills", items: [] },
    },
  };
}

/** A filled-in CV: the template picker previews, and the dev seed, use it so nothing shows up empty. */
export function sampleDoc(): CvDoc {
  const doc = starterDoc();
  doc.sections.profile = {
    type: "profile",
    fullName: "Jordan Lee",
    headline: "Product designer",
    email: "jordan@example.com",
    phone: "+1 555 010 4477",
    location: "Lisbon",
    links: ["example.com/jordan"],
  };
  doc.sections.summary = {
    type: "text",
    label: "Summary",
    html: "<p>Product designer with six years of experience shaping web and mobile apps, from early research to shipped features. Comfortable owning a problem end to end and working closely with engineers.</p>",
  };
  doc.sections.experience = {
    type: "dated",
    label: "Experience",
    items: [
      {
        id: "exp1",
        title: "Senior Product Designer",
        org: "Northwind Apps",
        start: "2022",
        end: "Present",
        html: "<ul><li><p>Led the redesign of the onboarding flow, lifting activation by 18%.</p></li><li><p>Built and maintained the design system used by four product teams.</p></li></ul>",
      },
      {
        id: "exp2",
        title: "Product Designer",
        org: "Contoso Studio",
        start: "2019",
        end: "2022",
        html: "<ul><li><p>Designed booking and payment flows for client projects.</p></li><li><p>Ran user interviews and usability tests every sprint.</p></li></ul>",
      },
      {
        id: "exp3",
        title: "Junior Designer",
        org: "Fabrikam",
        start: "2017",
        end: "2019",
        html: "<p>Produced marketing pages and email templates for B2B campaigns.</p>",
      },
    ],
  };
  doc.sections.education = {
    type: "dated",
    label: "Education",
    items: [
      {
        id: "edu1",
        title: "BA Communication Design",
        org: "Example University",
        start: "2013",
        end: "2017",
        html: "",
      },
    ],
  };
  doc.sections.skills = {
    type: "skills",
    label: "Skills",
    items: [
      { id: "sk1", name: "Figma", level: 5 },
      { id: "sk2", name: "User research", level: 4 },
      { id: "sk3", name: "Prototyping", level: 4 },
      { id: "sk4", name: "Design systems", level: 4 },
      { id: "sk5", name: "HTML & CSS", level: 3 },
      { id: "sk6", name: "Workshop facilitation", level: 3 },
    ],
  };
  return doc;
}
