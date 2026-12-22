import type { StyleTokens } from "@cv/schema";

/**
 * A template is data: default style tokens, a column layout, a way to draw skills and its CSS.
 *
 * Column layouts:
 * - single: every section in one column, profile first.
 * - split: `<aside class="side">` then `<main class="main">`; the CSS decides which side is which.
 * - banner: profile sections in a full-width `<header class="banner">`, then main and side columns.
 *
 * Every template stays plain text in reading order (no images, no icon fonts, no text boxes), so
 * the PDF reads cleanly in applicant tracking systems.
 */
export type Template = {
  id: string;
  name: string;
  /** One line shown in the template picker. */
  description: string;
  columns: "single" | "split" | "banner";
  skills: "dots" | "bars" | "tags";
  defaults: StyleTokens;
  css: string;
};

const sans = "'Segoe UI', Helvetica, Arial, sans-serif";
const book = "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
const garamond = "Garamond, 'Palatino Linotype', 'Book Antiqua', Georgia, serif";
const hair = "color-mix(in srgb, var(--text) 18%, transparent)";

export const templates: Template[] = [
  {
    id: "classic",
    name: "Classic",
    description: "One column, serif, a single rule under the header.",
    columns: "single",
    skills: "dots",
    defaults: { accent: "#1f5f8b", text: "#1d1d1f", background: "#ffffff", font: "Georgia, serif" },
    css: `
.profile { border-bottom: 2px solid var(--accent); padding-bottom: 10px; }
.profile .contact { display: flex; flex-wrap: wrap; gap: 4px 16px; }`,
  },
  {
    id: "split",
    name: "Split",
    description: "Tinted side column for contact and skills.",
    columns: "split",
    skills: "dots",
    defaults: { accent: "#0f766e", text: "#1f2937", background: "#ffffff", font: sans },
    css: `
.page { display: grid; grid-template-columns: 68mm 1fr; padding: 0; }
.side { background: color-mix(in srgb, var(--accent) 10%, var(--background)); padding: 16mm 8mm; }
.main { padding: 16mm 12mm; }`,
  },

  // Margin: section titles hang in a left gutter, content runs beside them. Quiet and editorial.
  {
    id: "margin",
    name: "Margin",
    description: "Section titles in a left gutter. Quiet and editorial.",
    columns: "single",
    skills: "tags",
    defaults: { accent: "#9a3412", text: "#1c1917", background: "#ffffff", font: book },
    css: `
.page { padding: 18mm 16mm 16mm; }
.profile { padding-bottom: 6mm; margin-bottom: 7mm; border-bottom: 1.5px solid var(--text); }
.profile h1 { font-size: 30pt; font-weight: 400; letter-spacing: -.015em; }
.profile .headline { font-size: 12.5pt; color: var(--accent); margin-top: 6px; }
.profile .contact { display: flex; flex-wrap: wrap; gap: 2px 18px; margin-top: 10px; }
section:not(.profile) { display: grid; grid-template-columns: 34mm 1fr; column-gap: 6mm;
  padding-top: 9px; border-top: 1px solid ${hair}; margin-bottom: 12px; }
section:not(.profile) > h2 { grid-column: 1; grid-row: 1 / span 40; margin: 2px 0 0; font-size: 8.5pt; }
section:not(.profile) > :not(h2) { grid-column: 2; }
.item-head { font-weight: 700; }
.dates { font-variant-numeric: tabular-nums; }
.skills { display: flex; flex-wrap: wrap; gap: 4px 6px; }
.skills li { border: 1px solid ${hair}; border-radius: 3px; padding: 1px 8px; font-size: 9.5pt; margin: 0; }`,
  },

  // Executive: centred masthead, small-caps rules, almost no colour. For senior and formal roles.
  {
    id: "executive",
    name: "Executive",
    description: "Centred masthead and small-caps rules. Formal.",
    columns: "single",
    skills: "tags",
    defaults: { accent: "#1e3a5f", text: "#111827", background: "#ffffff", font: garamond },
    css: `
.page { padding: 17mm 19mm; }
.profile { text-align: center; padding-bottom: 5mm; margin-bottom: 7mm; border-bottom: 3px double var(--accent); }
.profile h1 { font-size: 27pt; font-weight: 400; letter-spacing: .07em; text-transform: uppercase; }
.profile .headline { font-style: italic; font-size: 13pt; margin-top: 6px; }
.profile .contact { display: flex; flex-wrap: wrap; justify-content: center; margin-top: 9px; }
.profile .contact li + li::before { content: "·"; margin: 0 .8em; color: var(--accent); }
h2 { color: var(--text); font-size: 10pt; letter-spacing: .2em; padding-bottom: 3px; margin-bottom: 8px;
  border-bottom: 1px solid ${hair}; }
.dates, .org { font-style: italic; }
.skills { display: block; }
.skills li { display: inline; margin: 0; }
.skills li:not(:last-child)::after { content: ", "; }`,
  },

  // Banner: a solid header block, a wide main column and a tinted side column on the right.
  {
    id: "banner",
    name: "Banner",
    description: "Solid header block with a tinted side column.",
    columns: "banner",
    skills: "bars",
    defaults: { accent: "#165a72", text: "#1f2933", background: "#ffffff", font: sans },
    css: `
.page { padding: 0; display: flex; flex-direction: column; }
.banner { background: var(--accent); color: var(--on-accent); padding: 15mm 16mm 11mm; }
.banner .profile { border: 0; padding: 0; margin: 0; }
.banner h1 { font-size: 29pt; letter-spacing: -.01em; }
.banner .headline { font-size: 13pt; margin-top: 5px; }
.banner .contact { display: flex; flex-wrap: wrap; gap: 2px 18px; margin-top: 11px; font-size: 9.5pt; }
.cols { display: grid; grid-template-columns: 1fr 62mm; flex: 1; }
.main { padding: 10mm 10mm 14mm 16mm; }
.side { padding: 10mm 14mm 14mm 8mm; background: color-mix(in srgb, var(--accent) 6%, var(--background)); }
h2 { padding-bottom: 4px; border-bottom: 2px solid var(--accent); margin-bottom: 8px; }`,
  },

  // Meridian: a solid sidebar in the accent colour carries name, contact and skills.
  {
    id: "meridian",
    name: "Meridian",
    description: "Solid sidebar carries name, contact and skills.",
    columns: "split",
    skills: "bars",
    defaults: { accent: "#1f2a44", text: "#1f2937", background: "#ffffff", font: sans },
    css: `
.page { display: grid; grid-template-columns: 72mm 1fr; padding: 0; }
.side { background: var(--accent); color: var(--on-accent); padding: 16mm 8mm; }
.side .profile { border: 0; padding: 0; margin-bottom: 10mm; }
.side h1 { font-size: 25pt; line-height: 1.08; letter-spacing: -.01em; }
.side .headline { margin-top: 7px; font-size: 11.5pt; }
.side .contact { margin-top: 12px; font-size: 9.5pt; overflow-wrap: anywhere; }
.side .contact li { margin-bottom: 4px; }
.side h2 { color: var(--on-accent); padding-bottom: 4px; border-bottom: 1px solid color-mix(in srgb, var(--on-accent) 35%, transparent); }
.side .bar { background: color-mix(in srgb, var(--on-accent) 25%, transparent); }
.side .bar i { background: var(--on-accent); }
.main { padding: 16mm 13mm 16mm 12mm; }`,
  },

  // Thread: a vertical line ties the entries of each section together, like a career path.
  {
    id: "thread",
    name: "Thread",
    description: "A line ties each section's entries together.",
    columns: "single",
    skills: "tags",
    defaults: { accent: "#0e7490", text: "#18232b", background: "#ffffff", font: sans },
    css: `
.page { padding: 16mm 17mm; }
.profile { border: 0; padding-bottom: 6mm; }
.profile h1 { font-size: 28pt; font-weight: 800; letter-spacing: -.02em; }
.profile .headline { color: var(--accent); font-weight: 600; font-size: 12.5pt; }
.profile .contact { display: flex; flex-wrap: wrap; gap: 2px 16px; margin-top: 9px; }
h2 { display: flex; align-items: center; gap: 10px; letter-spacing: .14em; margin-bottom: 9px; }
h2::after { content: ""; flex: 1; height: 1px; background: color-mix(in srgb, var(--accent) 30%, transparent); }
section:not(.profile) .item { position: relative; padding-left: 7mm; margin-bottom: 12px; }
.item::before { content: ""; position: absolute; left: 0; top: .42em; width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
.item::after { content: ""; position: absolute; left: 3.5px; top: 1.2em; bottom: -12px; width: 1px;
  background: color-mix(in srgb, var(--accent) 35%, transparent); }
.item:last-child::after { display: none; }
.skills { display: flex; flex-wrap: wrap; gap: 5px 6px; }
.skills li { margin: 0; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); border-radius: 99px; padding: 1px 10px; font-size: 9.5pt; }`,
  },

  // Brief: dense on purpose. A one-line masthead, a narrow side column, smaller type.
  {
    id: "brief",
    name: "Brief",
    description: "Dense: narrow side column and smaller type.",
    columns: "banner",
    skills: "tags",
    defaults: {
      accent: "#374151",
      text: "#111827",
      background: "#ffffff",
      font: sans,
      fontSize: 13,
    },
    css: `
.page { padding: 0; display: flex; flex-direction: column; }
.banner { padding: 13mm 15mm 5mm; border-bottom: 2px solid var(--accent); }
.banner .profile { border: 0; padding: 0; margin: 0; display: grid; grid-template-columns: 1fr auto;
  column-gap: 16px; align-items: end; }
.banner h1 { font-size: 24pt; letter-spacing: -.015em; }
.banner .headline { grid-column: 1; margin-top: 2px; }
.banner .contact { grid-column: 2; grid-row: 1 / span 2; text-align: right; margin: 0; }
.cols { display: grid; grid-template-columns: 1fr 54mm; flex: 1; }
.main { padding: 6mm 8mm 12mm 15mm; }
.side { padding: 6mm 12mm 12mm 7mm; border-left: 1px solid ${hair}; }
section { margin-bottom: 11px; }
h2 { font-size: 8.5pt; margin-bottom: 4px; }
.item { margin-bottom: 7px; }
.skills { display: flex; flex-wrap: wrap; gap: 3px 4px; }
.skills li { margin: 0; background: color-mix(in srgb, var(--accent) 9%, transparent); border-radius: 3px; padding: 1px 7px; font-size: 9pt; }`,
  },
];

export function getTemplate(id: string): Template {
  return templates.find((t) => t.id === id) ?? (templates[0] as Template);
}
