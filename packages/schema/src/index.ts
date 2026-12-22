import { z } from "zod";

export { diffPatch, mergePatch } from "./merge-patch.ts";

const id = z.string().min(1).max(64);
const short = z.string().max(200);
const html = z.string().max(20_000);

/** A small photo stored inside the CV as a data URL (the editor resizes it to about 400 px). */
export const PHOTO_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const ProfileSection = z.object({
  type: z.literal("profile"),
  fullName: short,
  headline: short,
  email: short,
  phone: short,
  location: short,
  links: z.array(short).max(10),
  photo: z.string().max(200_000).regex(PHOTO_PATTERN).optional(),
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
    sections: z.record(id, Section),
  })
  .refine(
    (d) => [...d.layout.main, ...d.layout.side].every((k) => k in d.sections),
    "layout lists a section that does not exist",
  );

export const CvPatchable = z.object({
  title: z.string().min(1).max(200),
  doc: CvDoc,
});

export type ProfileSection = z.infer<typeof ProfileSection>;
export type TextSection = z.infer<typeof TextSection>;
export type DatedSection = z.infer<typeof DatedSection>;
export type DatedItem = z.infer<typeof DatedItem>;
export type SkillItem = z.infer<typeof SkillItem>;
export type SkillsSection = z.infer<typeof SkillsSection>;
export type Section = z.infer<typeof Section>;
export type StyleTokens = z.infer<typeof StyleTokens>;
export type CvDoc = z.infer<typeof CvDoc>;

export const AI_TASKS = ["summary", "improve", "proofread", "skills"] as const;
export type AiTask = (typeof AI_TASKS)[number];

export function starterDoc(): CvDoc {
  return {
    template: "classic",
    style: {},
    layout: { main: ["summary", "experience", "education"], side: ["profile", "skills"] },
    sections: {
      profile: {
        type: "profile",
        fullName: "Your Name",
        headline: "Your headline",
        email: "",
        phone: "",
        location: "",
        links: [],
      },
      summary: { type: "text", label: "Summary", html: "<p>A short summary about you.</p>" },
      experience: { type: "dated", label: "Experience", items: [] },
      education: { type: "dated", label: "Education", items: [] },
      skills: { type: "skills", label: "Skills", items: [] },
    },
  };
}
