import type { StyleTokens } from "@cv/schema";

/**
 * A template is data: default style tokens, a column layout, a way to draw skills and its CSS.
 *
 * Column layouts:
 * - single: every section in one column, profile first.
 * - split: `<aside class="side">` then `<main class="main">`; the CSS decides which side is which.
 * - banner: profile sections in a full-width `<header class="banner">`, then main and side columns.
 *
 * A banner template that names a `sidebar` places sections itself, whatever column the CV saved
 * them in (see `placeSections`), and writes the side column before the main one: the short column
 * first keeps a long Experience in one piece in the PDF's text.
 *
 * Screening systems read the PDF's text, not the page. Every template keeps it real text (no icon
 * fonts, nothing typed for decoration) and in order, name first, each heading with its content:
 * `apps/api/src/services/pdf-text.test.ts` exports them all and reads them back. To keep it so, no
 * wide letter spacing, no `opacity` on text, and no CSS `order`, reversed flex row, clipping or
 * z-index on boxes that hold text. A reader that guesses columns from positions may still read a
 * side column first, which is why only the plain one-column templates are marked for screening.
 */
export type Template = {
  id: string;
  name: string;
  /** One line shown in the template picker. */
  description: string;
  columns: "single" | "split" | "banner";
  /** The sections this template draws in its side column; skills means every skills list. */
  sidebar?: ("summary" | "education" | "skills")[];
  /** Sections drawn in the header, under the profile. */
  header?: "summary"[];
  /** Marked in the picker as best read by screening systems: one column, nothing set to the side. */
  screening?: boolean;
  skills: "dots" | "bars" | "tags" | "rings";
  /** A colour for headings on the accent, drawn as `--highlight` only where it stays readable. */
  highlight?: string;
  defaults: StyleTokens;
  css: string;
};

const sans = "'Segoe UI', Helvetica, Arial, sans-serif";
const book = "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
const garamond = "Garamond, 'Palatino Linotype', 'Book Antiqua', Georgia, serif";
/**
 * Paints a full-height column (a sidebar, or the right column when `right`) as the document background,
 * tiled one sheet tall. A background on the grid or the column itself stops short on later printed
 * pages, because Chromium does not stretch grid items across page breaks.
 */
const sideBg = (mm: number, color: string, right = false) =>
  `.cv-html { background: linear-gradient(to ${right ? "left" : "right"}, ${color} 0 calc(${mm}mm * var(--zoom)), var(--background) calc(${mm}mm * var(--zoom))) 0 0 / 100% var(--sheet-h) repeat-y; }\n.cv-body { background: transparent; }`;
const hair = "color-mix(in srgb, var(--text) 18%, transparent)";
/** Skills as plain bullets, drawn so no character reaches the PDF's text. */
const bullets = `.skills li { position: relative; justify-content: flex-start; padding-left: 14px; margin-bottom: 5px; }
.skills li::before { content: ""; position: absolute; left: 3px; top: .55em; width: 4px; height: 4px; border-radius: 50%; background: currentColor; }`;
const mask = (shapes: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${shapes}</svg>`)}")`;
const contactShapes = {
  "c-phone":
    "<path d='M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2'/>",
  "c-email": "<rect x='3' y='5' width='18' height='14' rx='2'/><path d='m3 7 9 6 9-6'/>",
  "c-location":
    "<path d='M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z'/><circle cx='12' cy='10' r='2.5'/>",
  "c-link":
    "<circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'/>",
};
const contactMasks = (draw: (shapes: string) => string) =>
  Object.entries(contactShapes)
    .map(([item, shapes]) => `.contact li.${item} { --icon: ${mask(draw(shapes))}; }`)
    .join("\n");
/** An icon before each contact item, as a masked shape in the item's colour. */
const contactIcons = `
.contact li[class]::before { content: ""; display: inline-block; width: 1em; height: 1em; margin-right: .75em; vertical-align: -.15em;
  background: currentColor; -webkit-mask: var(--icon) center / contain no-repeat; mask: var(--icon) center / contain no-repeat; }
${contactMasks((shapes) => shapes)}`;
/** The same icons cut out of a square. Inside the SVG: Chromium drops mask-composite from PDFs. */
const boxedIcons = contactMasks(
  (shapes) =>
    `<mask id='m'><rect width='24' height='24' fill='#fff' stroke='none'/><g transform='translate(3.6 3.6) scale(.7)'>${shapes}</g></mask><rect width='24' height='24' rx='3' fill='#000' stroke='none' mask='url(#m)'/>`,
);
/** An icon before each heading: one per built-in section, and one for those the person added. */
const headingIcons = `
h2::before { content: ""; display: inline-block; width: 1.25em; height: 1.25em; margin-right: .75em; vertical-align: -.25em;
  background: currentColor; -webkit-mask: var(--icon) center / contain no-repeat; mask: var(--icon) center / contain no-repeat; }
section { --icon: ${mask("<rect x='5' y='3' width='14' height='18' rx='2'/><path d='M9 8h6M9 12h6M9 16h3'/>")}; }
section[data-s="summary"] { --icon: ${mask("<circle cx='12' cy='8' r='4'/><path d='M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'/>")}; }
section[data-s="experience"] { --icon: ${mask("<rect x='3' y='7' width='18' height='13' rx='2'/><path d='M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18'/>")}; }
section[data-s="education"] { --icon: ${mask("<path d='m12 4 10 5-10 5L2 9l10-5zM6 12v5c3 3 9 3 12 0v-5'/>")}; }
section[data-s="skills"] { --icon: ${mask("<path d='m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z'/>")}; }`;

export const templates: Template[] = [
  {
    id: "classic",
    name: "Classic",
    screening: true,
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
${sideBg(68, "color-mix(in srgb, var(--accent) 10%, var(--background))")}
.side { padding: 16mm 8mm; }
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
    screening: true,
    description: "Centred masthead and small-caps rules. Formal.",
    columns: "single",
    skills: "tags",
    defaults: { accent: "#1e3a5f", text: "#111827", background: "#ffffff", font: garamond },
    css: `
.page { padding: 17mm 19mm; }
.profile { text-align: center; padding-bottom: 5mm; margin-bottom: 7mm; border-bottom: 3px double var(--accent); }
.profile h1 { font-size: 27pt; font-weight: 400; letter-spacing: .06em; text-transform: uppercase; }
.profile .photo { margin: 0 auto 10px; }
.profile .headline { font-style: italic; font-size: 13pt; margin-top: 6px; }
.profile .contact { display: flex; flex-wrap: wrap; justify-content: center; margin-top: 9px; }
.profile .contact li + li::before { content: "·"; margin: 0 .8em; color: var(--accent); }
h2 { color: var(--text); font-size: 10pt; letter-spacing: .06em; padding-bottom: 3px; margin-bottom: 8px;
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
${sideBg(62, "color-mix(in srgb, var(--accent) 6%, var(--background))", true)}
.side { padding: 10mm 14mm 14mm 8mm; }
h2 { padding-bottom: 4px; border-bottom: 2px solid var(--accent); margin-bottom: 8px; }
.banner .contact a { color: inherit; }
`,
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
${sideBg(72, "var(--accent)")}
.side { color: var(--on-accent); padding: 16mm 8mm; }
.side .profile { border: 0; padding: 0; margin-bottom: 10mm; }
.side h1 { font-size: 25pt; line-height: 1.08; letter-spacing: -.01em; }
.side .headline { margin-top: 7px; font-size: 11.5pt; }
.side .contact { margin-top: 12px; font-size: 9.5pt; overflow-wrap: anywhere; }
.side .contact li { margin-bottom: 4px; }
.side h2 { color: var(--on-accent); padding-bottom: 4px; border-bottom: 1px solid color-mix(in srgb, var(--on-accent) 35%, transparent); }
.side .bar { background: color-mix(in srgb, var(--on-accent) 25%, transparent); }
.side .bar i { background: var(--on-accent); }
.main { padding: 16mm 13mm 16mm 12mm; }
.side .contact a { color: inherit; }
`,
  },

  // Thread: a vertical line ties the entries of each section together, like a career path.
  {
    id: "thread",
    name: "Thread",
    screening: true,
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
h2 { display: flex; align-items: center; gap: 10px; letter-spacing: .06em; margin-bottom: 9px; }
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
.banner .photo { grid-column: 1; width: 20mm; height: 20mm; }
.banner .headline { grid-column: 1; margin-top: 2px; }
.banner .contact { grid-column: 2; grid-row: 1 / span 3; text-align: right; margin: 0; }
.cols { display: grid; grid-template-columns: 1fr 54mm; flex: 1; }
.main { padding: 6mm 8mm 12mm 15mm; }
.side { padding: 6mm 12mm 12mm 7mm; border-left: 1px solid ${hair}; }
section { margin-bottom: 11px; }
h2 { font-size: 8.5pt; margin-bottom: 4px; }
.item { margin-bottom: 7px; }
.skills { display: flex; flex-wrap: wrap; gap: 3px 4px; }
.skills li { margin: 0; background: color-mix(in srgb, var(--accent) 9%, transparent); border-radius: 3px; padding: 1px 7px; font-size: 9pt; }`,
  },

  // ---- Layout-led set. Each follows a common résumé layout (where the photo, name, contact and
  // columns sit) with its own palette and type. All of them read cleanly with no photo. ----

  // Nightfall: dark full-height sidebar with a ringed photo; name, contact and a timeline on the right.
  {
    id: "nightfall",
    name: "Nightfall",
    description: "Dark sidebar with a ringed photo, name on top, timeline of roles.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#f2c200",
      secondary: "#1c2e39",
      link: "#b98a00",
      text: "#222831",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
${sideBg(72, "var(--secondary)")}
.page { display: grid; grid-template-columns: 72mm 1fr; align-content: start; padding: 0; }
.page::before { content: ""; grid-column: 1; grid-row: 1 / span 2; }
.side, .side .profile { display: contents; }
.photo { grid-column: 1; grid-row: 1 / span 2; width: 40mm; height: 40mm; margin: 12mm auto 6mm; border: 3px solid var(--accent); }
h1 { grid-column: 2; grid-row: 1; align-self: end; margin: 10mm 66mm 0 12mm; font-size: 24pt; font-weight: 500; letter-spacing: -.01em; }
.headline { grid-column: 2; grid-row: 2; align-self: start; margin: 3px 12mm 0; font-size: 9.5pt; color: color-mix(in srgb, var(--text) 70%, transparent); }
.contact { grid-column: 2; grid-row: 1; align-self: end; justify-self: end; margin: 10mm 12mm 0 0; max-width: 54mm; text-align: right; font-size: 8pt; overflow-wrap: anywhere; }
.side > section:not(.profile) { grid-column: 1; align-self: start; padding: 0 8mm; margin: 0 0 7mm; color: var(--background); }
.side > section:first-of-type { margin-top: 0; }
.side h2 { color: var(--background); }
.side h2::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 7px; background: var(--accent); }
.main { grid-column: 2; grid-row: 3 / span 40; align-self: start; padding: 8mm 12mm 14mm; }
.main h2 { color: var(--text); font-weight: 800; }
.main h2::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 7px; border: 1.5px solid var(--accent); }
.main .item { position: relative; padding-left: 12px; border-left: 2px solid color-mix(in srgb, var(--accent) 45%, transparent); }
.main .item::before { content: ""; position: absolute; left: -5px; top: 3px; width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
.item-head { flex-direction: column-reverse; align-items: flex-start; gap: 0; font-size: 12pt; font-weight: 500; }
.dates { font-size: 7.5pt; }
.skills.bars li { display: block; margin-bottom: 9px; font-size: 9pt; }
.bar { width: 100%; height: 3px; margin-top: 4px; border-radius: 0; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--background) 28%, transparent) 0 6px, transparent 6px 9px); }
.bar i { border-radius: 0; background: repeating-linear-gradient(90deg, var(--accent) 0 6px, transparent 6px 9px); }
.dates { color: color-mix(in srgb, var(--text) 62%, var(--background)); }
`,
  },

  // Blush: centred photo and a big serif title over a rule; copy on the left, contact and bars on the right.
  {
    id: "blush",
    name: "Blush",
    description: "Centred photo and serif title, contact and skill bars in a right column.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#f4a98a",
      secondary: "#fbe3d8",
      link: "#1d6fb8",
      text: "#222222",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "'Source Serif 4', Georgia, serif",
    },
    css: `
.page { display: grid; grid-template-columns: 1fr 58mm; column-gap: 10mm; align-content: start; padding: 0 16mm 16mm; }
.side, .side .profile { display: contents; }
.photo { grid-column: 1 / -1; grid-row: 1; justify-self: center; width: 30mm; height: 30mm; margin: 12mm 0 5mm; }
.headline { grid-column: 1 / -1; grid-row: 2; margin: 0; text-align: center; font-family: var(--header-font); font-weight: 400; font-size: 25pt; line-height: 1.1; text-transform: uppercase; }
h1 { grid-column: 1 / -1; grid-row: 3; margin: 8px 0 8mm; padding-bottom: 7mm; text-align: center; font-size: 8.5pt; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--accent); border-bottom: 1px solid ${hair}; }
.contact { grid-column: 2; grid-row: 4; align-self: start; margin: 0 0 8mm; font-size: 8.5pt; overflow-wrap: anywhere; }
.contact li { margin-bottom: 4px; }
.side > section:not(.profile) { grid-column: 2; align-self: start; }
.main { grid-column: 1; grid-row: 4 / span 40; align-self: start; }
h2 { color: var(--text); font-size: 9pt; font-weight: 700; letter-spacing: .06em; }
.skills.bars li { display: block; margin-bottom: 10px; font-size: 9pt; }
.bar { width: 100%; height: 7px; margin-top: 4px; border-radius: 99px; background: var(--secondary); }
.bar i { border-radius: 99px; }
.dates { color: color-mix(in srgb, var(--text) 62%, var(--background)); }
`,
  },

  // Sunrise: photo and big serif name centred over a colour band that carries the headline and contact;
  // a narrow column on the left, the work history on the right.
  {
    id: "sunrise",
    name: "Sunrise",
    description: "Centred photo and serif name over a colour band, narrow left column.",
    columns: "banner",
    skills: "bars",
    defaults: {
      accent: "#f7d02f",
      secondary: "#6b6b6b",
      link: "#1a1a1a",
      text: "#1a1a1a",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "'Playfair Display', Georgia, serif",
    },
    css: `
.page { padding: 0; display: flex; flex-direction: column; }
.banner { text-align: center; padding: 12mm 16mm 9mm; background: linear-gradient(var(--background) 0 20mm, var(--accent) 20mm); }
.banner:has(.photo) { background: linear-gradient(var(--background) 0 47mm, var(--accent) 47mm); }
.banner .profile { border: 0; margin: 0; padding: 0; }
.banner .photo { width: 26mm; height: 26mm; margin: 0 auto 3mm; }
.banner h1 { font: 500 30pt/1.1 var(--header-font); letter-spacing: -.01em; }
.banner .headline { margin-top: 11px; font-size: 9.5pt; font-weight: 700; color: var(--on-accent); }
.banner .contact { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; margin-top: 5px; font-size: 8.5pt; color: var(--on-accent); }
.cols { display: grid; grid-template-columns: 62mm 1fr; flex: 1; }
.side { order: -1; padding: 9mm 6mm 14mm 16mm; }
.main { padding: 9mm 16mm 14mm 8mm; }
h2 { color: var(--text); font-size: 8pt; font-weight: 700; letter-spacing: .06em; }
.item-head { flex-direction: column-reverse; align-items: flex-start; gap: 0; font: 600 11pt var(--header-font); }
.dates { font: 400 7.5pt var(--font); }
.org { font-style: normal; }
.skills.bars li { display: block; margin-bottom: 8px; font-size: 9pt; }
.bar { width: 100%; height: 2px; margin-top: 3px; border-radius: 0; }
.bar i { border-radius: 0; }
.banner .contact a { color: inherit; }
`,
  },

  // Tide: curved colour band with a photo straddling its edge, then work history and a rings-style sidebar.
  {
    id: "tide",
    name: "Tide",
    description: "Curved colour band, photo on its edge, serif headings, skill rings.",
    columns: "banner",
    skills: "rings",
    defaults: {
      accent: "#2b7bb9",
      secondary: "#173247",
      link: "#2b7bb9",
      text: "#222831",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "Merriweather, Georgia, serif",
    },
    css: `
.page { padding: 0; display: flex; flex-direction: column; }
.banner { position: relative; text-align: center; padding: 11mm 16mm 6mm; }
.banner:has(.photo) { padding-top: 17mm; }
.banner::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 14mm; background: var(--secondary); border-radius: 0 0 50% 50% / 0 0 8mm 8mm; }
.banner:has(.photo)::before { height: 34mm; border-radius: 0 0 50% 50% / 0 0 12mm 12mm; }
.banner > * { position: relative; }
.banner .profile { border: 0; margin: 0; padding: 0; }
.banner .photo { width: 32mm; height: 32mm; margin: 0 auto 4mm; border: 4px solid var(--background); }
.banner h1 { margin-top: 10mm; font: 600 24pt/1.1 var(--header-font); color: var(--accent); }
.banner:has(.photo) h1 { margin-top: 0; }
.banner .headline { margin-top: 3px; font-size: 10.5pt; }
.banner .contact { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; margin-top: 6px; font-size: 8.5pt; }
.cols { display: grid; grid-template-columns: 1fr 64mm; flex: 1; }
.main { padding: 8mm 8mm 14mm 16mm; }
.side { padding: 8mm 16mm 14mm 4mm; }
h2 { color: var(--accent); font: 600 12.5pt var(--header-font); text-transform: none; letter-spacing: 0; }
.item-head { flex-direction: column-reverse; align-items: flex-start; gap: 0; font: 600 10.5pt var(--header-font); }
.dates { font: 400 7.5pt var(--font); }
.org { color: var(--accent); font-style: normal; font-weight: 600; }
.skills.rings li { justify-content: flex-start; align-items: center; gap: 9px; font-size: 9pt; }
.ring { flex: none; display: grid; place-items: center; width: 9mm; height: 9mm; border: 2px solid var(--accent); border-radius: 50%; font-size: 8pt; color: var(--accent); }
.dates { color: color-mix(in srgb, var(--text) 62%, var(--background)); }
`,
  },

  // Heather: the left column opens with a colour block holding a hexagon photo, name and contact; the
  // work history sits on a tinted panel to the right.
  {
    id: "heather",
    name: "Heather",
    description: "Colour block with hexagon photo and contact, work history on a tinted panel.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#6f6c8a",
      secondary: "#f1f1f5",
      link: "#6f6c8a",
      text: "#2a2a35",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 78mm 1fr; padding: 0; }
.side { padding: 0 0 12mm; }
.side .profile { margin: 0 0 8mm; padding: 12mm 8mm 9mm; text-align: center; background: var(--accent); color: var(--on-accent); }
.side .photo { width: 38mm; height: 42mm; margin: 0 auto 9px; border-radius: 0; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
.side h1 { font-size: 19pt; font-weight: 600; }
.side .headline { margin-top: 4px; font-size: 9.5pt; color: color-mix(in srgb, var(--on-accent) 80%, transparent); }
.side .contact { margin-top: 10px; font-size: 8.5pt; overflow-wrap: anywhere; }
.side > section:not(.profile) { padding: 0 9mm; }
.main { padding: 12mm 10mm 14mm; background: var(--secondary); }
h2 { color: var(--text); font-size: 10pt; font-weight: 700; text-transform: none; letter-spacing: 0; }
h2::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 8px; border: 1.5px solid var(--text); }
.dates { font-size: 8pt; }
.skills.bars li { display: block; margin-bottom: 8px; font-size: 9pt; }
.bar { width: 100%; margin-top: 3px; }
.dates { color: color-mix(in srgb, var(--text) 62%, var(--background)); }
.side .profile a { color: inherit; }
`,
  },

  // Garnet: a colour bar across the top, a square photo flush in the left column, name and contact right.
  {
    id: "garnet",
    name: "Garnet",
    description: "Top colour bar, flush square photo, filled heading bars.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#b30000",
      secondary: "#666666",
      link: "#b30000",
      text: "#222222",
      background: "#ffffff",
      font: "Roboto, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 72mm 1fr; align-content: start; padding: 0; border-top: 8mm solid var(--accent); }
.page::before { content: ""; grid-column: 1; grid-row: 1 / span 3; }
.side, .side .profile { display: contents; }
.photo { grid-column: 1; grid-row: 1 / span 3; width: 100%; height: 78mm; margin: 0; border-radius: 0; }
h1 { grid-column: 2; grid-row: 1; align-self: end; margin: 8mm 12mm 0 10mm; font-size: 26pt; font-weight: 700; letter-spacing: -.01em; color: var(--accent); }
.headline { grid-column: 2; grid-row: 2; margin: 4px 12mm 0 10mm; font-size: 11pt; }
.contact { grid-column: 2; grid-row: 3; align-self: start; display: flex; flex-wrap: wrap; gap: 2px 14px; margin: 8px 12mm 0 10mm; padding-bottom: 5mm; font-size: 8.5pt; border-bottom: 1px solid ${hair}; }
.side > section:not(.profile) { grid-column: 1; align-self: start; padding: 6mm 5mm 0; margin: 0; }
.main { grid-column: 2; grid-row: 4 / span 40; align-self: start; padding: 6mm 12mm 14mm 10mm; }
h2 { margin-bottom: 8px; padding: 2px 3mm; background: var(--accent); color: var(--on-accent); font-size: 9.5pt; font-weight: 700; text-transform: none; letter-spacing: 0; }
.dates { color: var(--accent); font-weight: 700; opacity: 1; }
.skills.bars li { display: block; margin-bottom: 8px; font-size: 9pt; }
.bar { width: 100%; margin-top: 3px; }`,
  },

  // Dune: one solid full-height left column with name, contact and dashed skill bars; the main column is plain.
  {
    id: "dune",
    name: "Dune",
    description: "Solid left column holding name, contact and skills. Plain right column.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#c2a35b",
      secondary: "#7a7a7a",
      link: "#7a7a7a",
      text: "#2b2b2b",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 70mm 1fr; padding: 0; }
${sideBg(70, "var(--accent)")}
.side { padding: 14mm 8mm; color: var(--on-accent); }
.side .profile { border: 0; margin-bottom: 8mm; padding: 0; }
.side .photo { width: 34mm; height: 34mm; margin-bottom: 12px; }
.side h1 { font-size: 22pt; font-weight: 500; letter-spacing: -.01em; }
.side .headline { margin-top: 4px; font-size: 10pt; color: color-mix(in srgb, var(--on-accent) 80%, transparent); }
.side .contact { margin-top: 12px; font-size: 8.5pt; overflow-wrap: anywhere; }
.side h2 { color: var(--on-accent); font-size: 12pt; font-weight: 500; text-transform: none; letter-spacing: 0; }
.main { padding: 14mm 12mm; }
.main h2 { color: var(--text); padding-bottom: 4px; font-weight: 700; border-bottom: 1px solid ${hair}; }
.item-head { flex-direction: column-reverse; align-items: flex-start; gap: 0; }
.dates { font-size: 8pt; font-style: italic; }
.skills.bars li { display: block; margin-bottom: 9px; font-size: 9pt; }
.bar { width: 100%; height: 3px; margin-top: 4px; border-radius: 0; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--on-accent) 30%, transparent) 0 6px, transparent 6px 9px); }
.bar i { border-radius: 0; background: repeating-linear-gradient(90deg, var(--on-accent) 0 6px, transparent 6px 9px); }
.side .contact a { color: inherit; }
`,
  },

  // Lagoon: solid left column with a flush photo on top; name and contact to the photo's right.
  {
    id: "lagoon",
    name: "Lagoon",
    description: "Solid left column with flush photo on top, name beside it.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#0c7d84",
      secondary: "#5f6b6d",
      link: "#0c7d84",
      text: "#20292b",
      background: "#ffffff",
      font: "Roboto, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 72mm 1fr; align-content: start; padding: 0; border-top: 4mm solid var(--accent); }
${sideBg(72, "var(--accent)")}
.page::before { content: ""; grid-column: 1; grid-row: 1 / span 3; }
.side, .side .profile { display: contents; }
.photo { grid-column: 1; grid-row: 1 / span 3; width: 100%; height: 64mm; margin: 0; border-radius: 0; }
h1 { grid-column: 2; grid-row: 1; align-self: end; margin: 10mm 12mm 0 10mm; font-size: 26pt; font-weight: 500; color: var(--accent); }
.headline { grid-column: 2; grid-row: 2; margin: 3px 12mm 0 10mm; font-size: 11pt; font-weight: 700; color: var(--accent); }
.contact { grid-column: 2; grid-row: 3; align-self: start; display: flex; flex-wrap: wrap; gap: 2px 14px; margin: 8px 12mm 0 10mm; font-size: 8.5pt; }
.side > section:not(.profile) { grid-column: 1; align-self: start; padding: 6mm 8mm 0; margin: 0; color: var(--on-accent); }
.side h2 { color: var(--on-accent); font-size: 10.5pt; font-weight: 700; text-transform: none; letter-spacing: 0; }
.main { grid-column: 2; grid-row: 4 / span 40; align-self: start; padding: 4mm 12mm 14mm 10mm; }
.main h2 { color: var(--accent); font-size: 11pt; font-weight: 700; text-transform: none; letter-spacing: 0; }
.main .dates { color: var(--accent); font-weight: 600; opacity: 1; }
.skills.bars li { display: block; margin-bottom: 9px; font-size: 9pt; }
.bar { width: 100%; height: 3px; margin-top: 4px; border-radius: 0; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--on-accent) 30%, transparent) 0 6px, transparent 6px 9px); }
.bar i { border-radius: 0; background: repeating-linear-gradient(90deg, var(--on-accent) 0 6px, transparent 6px 9px); }`,
  },

  // Sapphire: a short colour block and a light, large name across the top; the photo sits above a solid
  // colour column that carries contact and skills.
  {
    id: "sapphire",
    name: "Sapphire",
    description: "Light oversized name on top, photo over a solid colour column.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#0b57c4",
      secondary: "#6b7280",
      link: "#0b57c4",
      text: "#222831",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 72mm 1fr; align-content: start; padding: 0; }
${sideBg(72, "var(--accent)")}
.page::before { content: ""; grid-column: 1; grid-row: 3; }
.side, .side .profile { display: contents; }
h1 { grid-column: 1 / -1; grid-row: 1; margin: 0; padding: 16mm 12mm 0 8mm; font-size: 28pt; font-weight: 300; letter-spacing: -.01em;
  background: linear-gradient(var(--accent), var(--accent)) left top / 72mm 7mm no-repeat, var(--background); }
.headline { grid-column: 1 / -1; grid-row: 2; margin: 0; padding: 4px 12mm 7mm 8mm; font-size: 12pt; color: var(--accent); background: var(--background); }
.photo { grid-column: 1; grid-row: 3; width: 100%; height: 70mm; margin: 0; border-radius: 0; }
.contact { grid-column: 1; grid-row: 4; padding: 6mm 8mm 0; margin: 0; font-size: 8.5pt; color: var(--on-accent); overflow-wrap: anywhere; }
.side > section:not(.profile) { grid-column: 1; align-self: start; padding: 6mm 8mm 0; margin: 0; color: var(--on-accent); }
.side h2 { color: var(--on-accent); font-size: 11pt; font-weight: 400; text-transform: none; letter-spacing: 0; }
.main { grid-column: 2; grid-row: 3 / span 40; align-self: start; padding: 8mm 12mm 14mm 10mm; }
.main h2 { color: var(--text); font-size: 12.5pt; font-weight: 400; text-transform: none; letter-spacing: 0; }
.skills.bars li { display: block; margin-bottom: 8px; font-size: 9pt; }
.bar { width: 100%; height: 3px; margin-top: 3px; background: color-mix(in srgb, var(--on-accent) 30%, transparent); }
.bar i { background: var(--on-accent); }
.contact a { color: inherit; }
`,
  },

  // Marigold: centred header (photo, big light title, name, one contact line), light headings over rules,
  // thin skill bars.
  {
    id: "marigold",
    name: "Marigold",
    description: "Centred header with a big light title, thin ruled headings.",
    columns: "banner",
    skills: "bars",
    defaults: {
      accent: "#f26522",
      secondary: "#8c8c8c",
      link: "#1f6fd1",
      text: "#333333",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { padding: 0; display: flex; flex-direction: column; }
.banner { padding: 12mm 16mm 4mm; text-align: center; }
.banner .profile { border: 0; margin: 0; padding: 0; }
.banner .photo { grid-row: 1; width: 26mm; height: 26mm; margin: 0 auto 4mm; }
.banner .headline { grid-row: 2; margin: 0; font-size: 25pt; font-weight: 300; color: var(--secondary); }
.banner h1 { grid-row: 3; margin-top: 3px; font-size: 13pt; font-weight: 700; letter-spacing: .02em; text-transform: uppercase; color: var(--accent); }
.banner .profile { display: grid; justify-items: center; }
.banner .contact { grid-row: 4; display: flex; flex-wrap: wrap; justify-content: center; gap: 0 12px; margin-top: 6px; font-size: 8.5pt; }
.cols { display: grid; grid-template-columns: 1fr 64mm; column-gap: 10mm; padding: 4mm 16mm 14mm; flex: 1; }
h2 { padding-bottom: 3px; margin-bottom: 9px; color: var(--secondary); font-size: 12pt; font-weight: 400; text-transform: none; letter-spacing: 0; border-bottom: 1px solid ${hair}; }
.dates { color: var(--accent); font-weight: 700; opacity: 1; font-size: 8.5pt; }
.org { color: var(--accent); font-style: normal; font-weight: 600; }
.skills.bars li { display: block; margin-bottom: 9px; font-size: 9pt; }
.bar { width: 100%; height: 3px; margin-top: 3px; background: color-mix(in srgb, var(--accent) 22%, transparent); }`,
  },

  // Cedar: a centred, unfilled sidebar (photo, spaced name, dashes, contact, thick skill bars); work on the right.
  {
    id: "cedar",
    name: "Cedar",
    description: "Centred sidebar with dividers and heavy skill bars, clean work column.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#111111",
      secondary: "#d9d9d9",
      link: "#111111",
      text: "#1a1a1a",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "Montserrat, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 62mm 1fr; padding: 0; }
.side { padding: 14mm 8mm; text-align: center; }
.side .profile { border: 0; padding: 0; margin-bottom: 8mm; }
.side .photo { width: 32mm; height: 32mm; margin: 0 auto 10px; }
.side h1 { font-size: 13pt; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; }
.side h1::after, .side .headline::after { content: ""; display: block; width: 9mm; height: 2px; margin: 9px auto; background: var(--accent); }
.side .headline { font-size: 8.5pt; letter-spacing: .06em; text-transform: uppercase; }
.side .contact { font-size: 8.5pt; overflow-wrap: anywhere; }
.side .contact li { margin-bottom: 3px; }
.side h2 { color: var(--text); font-weight: 700; }
.skills.bars li { display: block; margin-bottom: 9px; font-size: 9pt; }
.bar { width: 100%; height: 5px; margin-top: 4px; border-radius: 0; background: var(--secondary); }
.bar i { border-radius: 0; }
.main { padding: 14mm 14mm 14mm 6mm; }
.main h2 { padding-bottom: 4px; color: var(--text); font-size: 10pt; font-weight: 700; letter-spacing: .06em; border-bottom: 1px solid ${hair}; }
.dates { opacity: 1; font-weight: 600; font-size: 8.5pt; }
.dates { color: color-mix(in srgb, var(--text) 62%, var(--background)); }
`,
  },

  // ---- Second layout-led set. ----

  // Lakeview: a full-bleed gradient backdrop with a translucent panel; centred photo and name, then a
  // timeline with organisation and dates in a left column.
  {
    id: "lakeview",
    name: "Lakeview",
    description: "Dark backdrop and translucent panel, centred photo, timeline of roles.",
    columns: "single",
    skills: "bars",
    defaults: {
      accent: "#4f8fc7",
      secondary: "#000000",
      link: "#9ccbff",
      text: "#ffffff",
      background: "#0c2038",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
.cv-html { background: linear-gradient(180deg, var(--accent) 0, var(--background) 45%, var(--accent) 100%) !important; }
.cv-body { background: transparent; }
.page { width: calc(var(--page-w) - 28mm); min-height: calc(var(--page-h) - 28mm); margin: 14mm auto; padding: 12mm 10mm; background: color-mix(in srgb, var(--secondary) 48%, transparent); }
.profile { text-align: center; margin-bottom: 9mm; }
.profile .photo { width: 28mm; height: 28mm; margin: 0 auto 8px; border: 2px solid var(--text); }
h1 { font-size: 20pt; font-weight: 300; letter-spacing: .05em; text-transform: uppercase; }
.headline { margin-top: 5px; font-size: 11pt; font-style: italic; color: var(--link); }
.headline::after { content: ""; display: block; width: 42mm; height: 1px; margin: 8px auto 0; background: color-mix(in srgb, var(--text) 55%, transparent); }
.profile .contact { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; margin-top: 9px; font-size: 8.5pt; }
h2 { padding-left: 36mm; color: var(--text); font-size: 14pt; font-weight: 300; letter-spacing: .03em; }
section > .rich, section > .skills { padding-left: 36mm; }
.item { position: relative; display: grid; grid-template-columns: 30mm 1fr; margin-bottom: 14px; }
.item::before { content: ""; position: absolute; left: 30mm; top: 4px; bottom: -14px; width: 1px; background: color-mix(in srgb, var(--text) 45%, transparent); }
.item::after { content: ""; position: absolute; left: calc(30mm - 3px); top: 4px; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 2px var(--text); }
.item-head { display: contents; font-weight: 400; }
.item-head > span:first-child { grid-column: 2; grid-row: 1; padding-left: 6mm; font-size: 11pt; font-weight: 600; }
.item-head .dates { grid-column: 1; grid-row: 2; padding-right: 5mm; text-align: right; font-size: 7.5pt; color: color-mix(in srgb, var(--text) 75%, transparent); }
.org { grid-column: 1; grid-row: 1; padding-right: 5mm; text-align: right; font-size: 8pt; font-style: normal; color: color-mix(in srgb, var(--text) 85%, transparent); }
.item .rich { grid-column: 2; grid-row: 2 / span 2; padding-left: 6mm; font-size: 9pt; }
/* A list item kept whole inside this grid makes Chrome print the next entry over this one. */
.item .rich li { break-inside: auto; }
.skills { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 8mm; }
.skills.bars li { display: block; margin: 0; font-size: 8pt; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
.bar { width: 100%; height: 2px; margin-top: 4px; border-radius: 0; background: color-mix(in srgb, var(--text) 25%, transparent); }
.bar i { border-radius: 0; background: var(--link); }`,
  },

  // Ledger: a pale header band (photo left, name, contact), then each section as a left label column
  // and a content column; dated entries run on a dotted timeline with the dates on the left.
  {
    id: "ledger",
    name: "Ledger",
    description: "Pale header band, label column on the left, dated timeline.",
    columns: "banner",
    skills: "bars",
    defaults: {
      accent: "#2f9de0",
      secondary: "#f3f3f3",
      link: "#2f9de0",
      text: "#1c1c1c",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "Montserrat, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { padding: 0; display: flex; flex-direction: column; }
.banner { background: var(--secondary); padding: 12mm 14mm 9mm; border-bottom: 1px solid ${hair}; }
.banner .profile { display: grid; grid-template-columns: auto 1fr; column-gap: 7mm; align-items: center; border: 0; margin: 0; padding: 0; }
.banner .photo { grid-row: 1 / span 3; width: 26mm; height: 26mm; margin: 0; }
.banner h1, .banner .headline, .banner .contact { grid-column: 2; }
.banner .profile:not(:has(.photo)) { grid-template-columns: 1fr; }
.banner .profile:not(:has(.photo)) > * { grid-column: 1; }
.banner h1 { font-size: 23pt; font-weight: 700; letter-spacing: -.01em; }
.banner .headline { margin-top: 2px; font-size: 10.5pt; color: var(--accent); }
.banner .contact { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-top: 6px; font-size: 8pt; color: color-mix(in srgb, var(--text) 62%, var(--background)); }
.cols { display: flex; flex-direction: column; padding: 8mm 14mm 14mm; flex: 1; }
.main, .side { display: block; }
section:not(.profile) { display: grid; grid-template-columns: 34mm 1fr; margin-bottom: 14px; }
h2 { grid-column: 1; grid-row: 1; margin: 0; padding-right: 4mm; color: var(--text); font-size: 8.5pt; font-weight: 800; letter-spacing: .06em; }
section > .rich, section > .skills { grid-column: 2; grid-row: 1; }
section > .item { grid-column: 1 / -1; position: relative; display: grid; grid-template-columns: 34mm 1fr; margin-bottom: 9px; }
h2:has(~ .item) { grid-column: 1 / -1; margin-bottom: 8px; }
.item::before { content: ""; position: absolute; left: 34mm; top: 0; bottom: -9px; width: 1px; background: ${hair}; }
.item::after { content: ""; position: absolute; left: calc(34mm - 3px); top: 4px; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
.item-head { display: contents; font-weight: 400; }
.item-head > span:first-child { grid-column: 2; grid-row: 1; padding-left: 6mm; font-size: 9.5pt; font-weight: 700; }
.item-head .dates { grid-column: 1; grid-row: 1; font-size: 7.5pt; font-weight: 700; text-transform: uppercase; color: var(--text); opacity: 1; }
.org { grid-column: 2; grid-row: 2; padding-left: 6mm; color: color-mix(in srgb, var(--text) 55%, var(--background)); font-style: normal; font-size: 9pt; }
.item .rich { grid-column: 2; grid-row: 3; padding-left: 6mm; font-size: 8.5pt; }
.skills { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 8mm; }
.skills.bars li { display: block; margin: 0; font-size: 7pt; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
.bar { width: 100%; height: 3px; margin-top: 4px; border-radius: 0; background: color-mix(in srgb, var(--accent) 22%, transparent); }
.bar i { border-radius: 0; }`,
  },

  // Pennant: a colour block whose lower edge is cut to a point holds name and contact; the right column
  // runs a serif timeline with dotted entries.
  {
    id: "pennant",
    name: "Pennant",
    description: "Colour block cut to a point, serif timeline, grey heading tabs.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#0a8bf5",
      secondary: "#e4e4e4",
      link: "#0a8bf5",
      text: "#2a2a2a",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "Lora, Georgia, serif",
    },
    css: `
.page { display: grid; grid-template-columns: 66mm 1fr; padding: 0; }
.side { padding: 0 8mm 12mm; }
.side .profile { margin: 0 -8mm 6mm; padding: 14mm 8mm 22mm; color: var(--on-accent);
  background: linear-gradient(var(--accent), var(--accent)) top / 100% calc(82% + 1px) no-repeat,
    linear-gradient(to top right, transparent 50%, var(--accent) 50%) left bottom / calc(50% + 1px) 18% no-repeat,
    linear-gradient(to top left, transparent 50%, var(--accent) 50%) right bottom / calc(50% + 1px) 18% no-repeat; }
.side .photo { width: 26mm; height: 26mm; margin: 0 0 9px; border: 2px solid var(--on-accent); }
.side h1 { font-size: 20pt; font-weight: 600; letter-spacing: -.005em; }
.side .headline { margin-top: 4px; font-size: 9.5pt; }
.side .contact { margin-top: 10px; font-size: 8pt; font-weight: 700; overflow-wrap: anywhere; }
.side .contact li { margin-bottom: 3px; }
.side .contact a { color: inherit; }
.main { padding: 14mm 14mm 14mm 4mm; }
h2 { display: inline-block; margin: -4px 0 9px -7px; padding: 4px 0 0 7px; color: var(--text); font-size: 12.5pt; font-weight: 700; text-transform: none; letter-spacing: 0;
  background: linear-gradient(var(--secondary), var(--secondary)) left top / 22px 26px no-repeat; }
.skills.bars li { display: block; margin-bottom: 7px; font-size: 8.5pt; }
.bar { width: 100%; height: 2px; margin-top: 3px; border-radius: 0; background: color-mix(in srgb, var(--accent) 25%, transparent); }
.bar i { border-radius: 0; }
.main .item { position: relative; display: flex; flex-direction: column; padding: 0 0 4px 16px; border-left: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); }
.main .item::before { content: ""; position: absolute; left: -5px; top: 3px; width: 9px; height: 9px; border-radius: 50%; background: var(--accent); }
.item-head { display: contents; }
.item-head > span:first-child { order: 1; font: 600 11.5pt var(--header-font); }
.org { order: 2; color: var(--accent); font-style: normal; font-weight: 700; font-size: 9pt; }
.item-head .dates { order: 3; font-size: 7.5pt; color: color-mix(in srgb, var(--text) 55%, var(--background)); }
.item .rich { order: 4; font-size: 8.5pt; }`,
  },

  // Meadow: a solid sidebar with contact, objective and segmented skill bars; the right column leads
  // with the name and runs entries with a dates column on the left.
  {
    id: "meadow",
    name: "Meadow",
    description: "Solid sidebar with segmented skill bars, dates column on the right.",
    columns: "split",
    skills: "bars",
    defaults: {
      accent: "#37c3a0",
      secondary: "#6b7280",
      link: "#14866d",
      text: "#222222",
      background: "#ffffff",
      font: "'Open Sans', 'Segoe UI', Arial, sans-serif",
      headerFont: "'Open Sans', 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 62mm 1fr; align-content: start; padding: 0; }
${sideBg(62, "var(--accent)")}
.page::before { content: ""; grid-column: 1; grid-row: 1 / span 3; }
.side, .side .profile { display: contents; }
.photo { grid-column: 1; grid-row: 1; width: 32mm; height: 32mm; margin: 12mm auto 0; border: 3px solid var(--on-accent); }
.contact { grid-column: 1; grid-row: 2 / span 2; align-self: start; padding: 8mm 7mm 4mm; margin: 0; color: var(--on-accent); font-size: 8.5pt; overflow-wrap: anywhere; }
.contact li { margin-bottom: 4px; }
.contact a { color: inherit; }
h1 { grid-column: 2; grid-row: 1; align-self: end; margin: 14mm 14mm 0 12mm; font-size: 25pt; font-weight: 600; letter-spacing: -.01em; }
.headline { grid-column: 2; grid-row: 2; align-self: start; margin: 4px 14mm 0 12mm; font-size: 11pt; color: var(--secondary); }
.side > section:not(.profile) { grid-column: 1; align-self: start; padding: 0 7mm; margin-bottom: 7mm; color: var(--on-accent); }
.side h2 { color: var(--on-accent); font-size: 11pt; font-weight: 400; text-transform: none; letter-spacing: 0; }
.main { grid-column: 2; grid-row: 3 / span 40; align-self: start; padding: 6mm 14mm 14mm 12mm; }
.main h2 { padding-bottom: 3px; color: var(--text); font-size: 12pt; font-weight: 400; text-transform: none; letter-spacing: 0; border-bottom: 1px solid ${hair}; }
.main .item { display: grid; grid-template-columns: 24mm 1fr; margin-bottom: 12px; }
.item-head { display: contents; font-weight: 400; }
.item-head > span:first-child { grid-column: 2; grid-row: 1; font-weight: 700; }
.item-head .dates { grid-column: 1; grid-row: 1 / span 3; font-size: 8.5pt; white-space: normal; }
.org { grid-column: 2; grid-row: 2; font-style: normal; color: var(--secondary); }
.item .rich { grid-column: 2; grid-row: 3; font-size: 8.5pt; }
.skills.bars li { display: block; margin-bottom: 9px; font-size: 9pt; }
.bar { width: 100%; height: 6px; margin-top: 4px; border-radius: 0; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--on-accent) 28%, transparent) 0 9px, transparent 9px 11px); }
.bar i { border-radius: 0; background: repeating-linear-gradient(90deg, var(--on-accent) 0 9px, transparent 9px 11px); }`,
  },

  // Harbour: a solid column holds name, contact, education and skills; thick rules head the rest.
  {
    id: "harbour",
    name: "Harbour",
    description: "Navy column with name and skills, sand headings, ruled sections.",
    columns: "banner",
    sidebar: ["education", "skills"],
    skills: "tags",
    highlight: "#e2cdaa",
    defaults: {
      accent: "#2b4257",
      secondary: "#6b7280",
      text: "#1f2937",
      background: "#ffffff",
      font: "Inter, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 72mm 1fr; grid-template-rows: auto 1fr; padding: 0; }
${sideBg(72, "var(--accent)")}
.cols { display: contents; }
.banner, .side { grid-column: 1; min-width: 0; color: var(--on-accent); overflow-wrap: anywhere; box-decoration-break: clone; }
.banner { grid-row: 1; padding: 14mm 7mm 0 8mm; }
/* The side column carries the gap above it, so a second page starts below the edge too. */
.side { grid-row: 2; padding: 8mm 7mm 12mm 8mm; }
.main { grid-column: 2; grid-row: 1 / span 2; min-width: 0; padding: 13mm 12mm 14mm 10mm; }
.banner .profile { margin: 0; }
.banner .photo { width: 32mm; height: 32mm; margin: 0 0 6mm; }
.banner h1 { font-size: 23pt; font-weight: 700; text-transform: uppercase; overflow-wrap: break-word; }
.banner .headline { margin-top: 4px; font-size: 10.5pt; }
.banner .contact { margin-top: 8mm; font-size: 9pt; font-weight: 500; }
.banner .contact li { margin-bottom: 7px; }
.banner .contact a { color: inherit; }
h2 { font-size: 10.5pt; color: var(--text); padding-bottom: 7px; margin-bottom: 11px; border-bottom: 4px solid color-mix(in srgb, var(--text) 11%, var(--background)); }
/* The short rule is a background: a positioned one would print the heading after its entries. */
.side h2 { color: var(--highlight); border: 0; padding-bottom: 11px; margin-bottom: 8px;
  background: linear-gradient(color-mix(in srgb, var(--on-accent) 80%, var(--accent)) 0 0) left bottom / 25px 4px no-repeat; }
.main section { margin-bottom: 7mm; }
.main .item { margin-bottom: 14px; }
.main .item-head { display: grid; gap: 2px; }
.main .item-head > span:first-child { grid-row: 2; }
.main .item-head .dates { grid-row: 1; font-size: 8pt; text-transform: uppercase; white-space: normal; }
.org { font-style: normal; color: var(--secondary); }
.side .item { display: grid; margin-bottom: 11px; font-size: 9pt; }
.side .item-head { display: contents; }
.side .item-head > span:first-child { grid-row: 1; font-size: 9.5pt; font-weight: 700; }
.side .org { grid-row: 2; color: inherit; }
.side .org a { color: inherit; }
.side .item-head .dates { grid-row: 3; font-size: 8pt; font-weight: 600; text-transform: uppercase; white-space: normal; color: var(--highlight); }
.side .rich { grid-row: 4; }
.side .rich a { color: inherit; }
${bullets}
.skills li { font-size: 9pt; }`,
  },

  // Charcoal: a dark column with a round photo, contact, education and skills; headings trail a rule.
  {
    id: "charcoal",
    name: "Charcoal",
    description: "Dark sidebar with a round photo, headings that trail a rule.",
    columns: "banner",
    sidebar: ["education", "skills"],
    skills: "tags",
    defaults: {
      accent: "#312f30",
      secondary: "#5f5f5f",
      text: "#2b2b2b",
      background: "#ffffff",
      font: "Poppins, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 72mm 1fr; grid-template-rows: auto auto auto 1fr; padding: 0; }
${sideBg(72, "var(--accent)")}
.banner, .banner .profile, .cols { display: contents; }
.photo { grid-column: 1; grid-row: 1 / span 2; justify-self: center; align-self: center; width: 40mm; height: 40mm; margin: 13mm 0 3mm; }
h1, .headline { grid-column: 2; min-width: 0; margin: 0 12mm 0 10mm; font-weight: 300; text-transform: uppercase; letter-spacing: .06em; overflow-wrap: break-word; }
h1 { grid-row: 1; align-self: end; padding-top: 16mm; font-size: 27pt; }
.headline { grid-row: 2; align-self: start; margin-top: 5px; font-size: 12pt; }
.contact { grid-column: 1; grid-row: 3; min-width: 0; margin: 0; padding: 9mm 7mm 3mm 9mm; font-size: 8.5pt; font-weight: 500; color: var(--on-accent); overflow-wrap: anywhere; }
.contact li { margin-bottom: 8px; }
.contact a { color: inherit; }
/* A CV without a photo starts its contact at the top of the column. */
.page:not(:has(.photo)) .contact { grid-row: 1 / span 3; align-self: start; padding-top: 16mm; }
.side { grid-column: 1; grid-row: 4; min-width: 0; padding: 4mm 0 12mm 9mm; color: var(--on-accent); overflow-wrap: anywhere; box-decoration-break: clone; }
.main { grid-column: 2; grid-row: 3 / span 2; min-width: 0; padding: 9mm 12mm 14mm 10mm; }
h2 { display: flex; align-items: center; gap: 10px; font-size: 10pt; font-weight: 700; color: var(--text); margin-bottom: 9px; }
h2::after { content: ""; flex: 1; height: 1px; background: color-mix(in srgb, currentColor 35%, transparent); }
.side h2 { color: var(--on-accent); }
section { margin-bottom: 6mm; }
/* The heading rules run to the column edge; everything under them stops short of it. */
.side section { padding-right: 7mm; }
.side h2 { margin-right: -7mm; }
.side .item { display: grid; margin-bottom: 11px; font-size: 8.5pt; }
.side .item-head { display: contents; }
.side .item-head > span:first-child { grid-row: 1; font-weight: 400; }
.side .org { grid-row: 2; font-style: normal; font-weight: 600; }
.side .item-head .dates { grid-row: 3; color: inherit; white-space: normal; }
.side .item .rich { grid-row: 4; }
.side .org a, .side .rich a { color: inherit; }
.main .item { margin-bottom: 14px; }
.main .item-head { display: grid; gap: 1px; }
.main .item-head > span:first-child { grid-row: 2; letter-spacing: .05em; }
.main .item-head .dates { grid-row: 1; font-size: 10pt; white-space: normal; color: var(--text); }
.main .org { font-style: normal; color: var(--secondary); }
.main .rich { font-size: 9pt; }
${bullets}
.skills li { font-size: 9pt; margin-bottom: 7px; }
${contactIcons}`,
  },

  // Frame: contact beside a black bar, photo top right, education and skills in an outlined box.
  {
    id: "frame",
    name: "Frame",
    description: "Black bar by the contact, photo top right, outlined side box.",
    columns: "banner",
    sidebar: ["education", "skills"],
    skills: "tags",
    defaults: {
      accent: "#333132",
      secondary: "#555555",
      text: "#2f2f2f",
      background: "#ffffff",
      font: "Poppins, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { display: flex; flex-direction: column; padding: 0 13mm 13mm; }
.banner .profile { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto 1fr; column-gap: 8mm; margin: 0; padding: 20mm 0 4mm;
  background: linear-gradient(var(--accent) 0 0) left top / 6mm 100% no-repeat; }
.banner .photo { grid-column: 2; grid-row: 1 / span 3; align-self: center; width: 50mm; height: 50mm; margin: 0; }
.banner h1, .banner .headline, .banner .contact { grid-column: 1; padding-left: 10mm; }
.banner h1 { font-size: 29pt; font-weight: 300; text-transform: uppercase; overflow-wrap: break-word; }
.banner .headline { margin-top: 2px; font-size: 13pt; font-weight: 300; }
.banner .contact { align-self: end; margin-top: 10mm; font-size: 9pt; overflow-wrap: anywhere; }
.banner .contact li { margin-bottom: 7px; }
.banner .contact a { color: inherit; }
/* The gap above the box is here, so a second page repeats it. */
.cols { display: grid; grid-template-columns: 60mm minmax(0, 1fr); column-gap: 7mm; flex: 1; padding-top: 6mm; }
.side { padding: 7mm 5mm; border: 1.5px solid var(--accent); overflow-wrap: anywhere; box-decoration-break: clone; }
/* Nothing to box: the main column takes the width. */
.side:empty { display: none; }
.side:empty + .main { grid-column: 1 / -1; }
.main { padding-top: 7mm; }
h2 { font-size: 11.5pt; font-weight: 500; letter-spacing: .02em; color: var(--text); margin-bottom: 9px; }
section { margin-bottom: 7mm; }
.side .item { display: grid; margin-bottom: 10px; font-size: 8.5pt; }
.side .item-head { display: contents; }
.side .org { grid-row: 1; font-style: normal; font-weight: 600; }
.side .item-head > span:first-child { grid-row: 2; font-weight: 400; }
.side .item-head .dates { grid-row: 3; white-space: normal; }
.side .item .rich { grid-row: 4; }
.main .item { margin-bottom: 13px; }
.main .item-head { display: block; }
.main .item-head > span { display: block; }
.main .org { font-style: normal; color: var(--secondary); }
.main .rich { font-size: 9pt; }
${bullets}
.skills li { font-size: 9pt; }
${contactIcons}
/* The icons sit on the bar, and each line's text starts clear of it. */
.banner .contact li[class]::before { width: 3.4mm; height: 3.4mm; margin: 0 5.3mm 0 -8.7mm; background: var(--on-accent); }`,
  },

  // Angle: a light column under a diagonal corner holds a ringed photo, contact, education and skills.
  {
    id: "angle",
    name: "Angle",
    description: "Diagonal corner, ringed photo, icons by the headings.",
    columns: "banner",
    sidebar: ["education", "skills"],
    skills: "tags",
    defaults: {
      accent: "#8fa7a6",
      secondary: "#555555",
      link: "#3f6665",
      text: "#2f2f2f",
      background: "#ffffff",
      font: "Poppins, 'Segoe UI', Arial, sans-serif",
    },
    // Floats, so each column stacks on its own. Contact is positioned: a float's text is otherwise
    // written before the name.
    css: `
.page { position: relative; display: flow-root; padding: 0; }
/* A shape of its own: a background on the page would be drawn again on every printed page. */
.page::before { content: ""; position: absolute; left: 0; top: 0; width: 80mm; height: 80mm; background: var(--accent); clip-path: polygon(0 0, 100% 0, 0 100%); }
.page:not(:has(.photo))::before { width: 46mm; height: 46mm; }
${sideBg(80, "color-mix(in srgb, var(--text) 5%, var(--background))")}
.banner, .banner .profile, .cols { display: contents; }
.photo { position: relative; float: left; width: 56mm; height: 56mm; margin: 12mm 12mm 9mm; border: 4mm solid var(--background); }
h1, .headline { margin: 0 0 0 80mm; padding: 0 12mm 0 9mm; text-transform: uppercase; letter-spacing: .06em; overflow-wrap: break-word; }
h1 { padding-top: 30mm; font-size: 23pt; font-weight: 700; }
.headline { margin-top: 5px; font-size: 11.5pt; font-weight: 600; }
.contact { position: relative; float: left; clear: left; width: 80mm; margin: 0; padding: 0 8mm 0 9mm; font-size: 8.5pt; overflow-wrap: anywhere; }
.contact li { margin-bottom: 8px; }
.contact a { color: inherit; }
.contact li[class]::before { width: 1.5em; height: 1.5em; vertical-align: -.4em; }
.side { float: left; clear: left; width: 80mm; padding: 8mm 10mm 12mm 9mm; overflow-wrap: anywhere; box-decoration-break: clone; }
.main { margin-left: 80mm; padding: 11mm 12mm 14mm 9mm; }
h2 { font-size: 10.5pt; color: var(--text); padding-bottom: 8px; margin-bottom: 10px; border-bottom: 1px solid color-mix(in srgb, var(--text) 70%, var(--background)); }
section { margin-bottom: 7mm; }
.side .item { display: grid; margin-bottom: 11px; font-size: 8.5pt; }
.side .item-head { display: contents; }
.side .item-head > span:first-child { grid-row: 1; font-weight: 400; }
.side .org { grid-row: 2; font-style: normal; font-weight: 700; }
.side .item-head .dates { grid-row: 3; color: inherit; white-space: normal; }
.side .item .rich { grid-row: 4; }
.main .item { margin-bottom: 14px; }
.main .item-head { display: block; }
.main .item-head > span { display: block; }
.main .org { font-style: normal; color: var(--secondary); }
.main .rich { font-size: 9pt; }
${bullets}
.skills li { font-size: 9pt; margin-bottom: 8px; }
${contactIcons}
${headingIcons}`,
  },

  // Sage: a dark band with name and summary, and a lighter column over it with the photo.
  {
    id: "sage",
    name: "Sage",
    description: "Dark header band, overlapping column, dates beside a rule.",
    columns: "banner",
    sidebar: ["education", "skills"],
    header: ["summary"],
    skills: "tags",
    defaults: {
      accent: "#676f65",
      secondary: "#5f645e",
      link: "#4c544a",
      text: "#262626",
      background: "#ffffff",
      font: "Poppins, 'Segoe UI', Arial, sans-serif",
    },
    css: `
.page { position: relative; display: grid; grid-template-columns: 8mm 68mm minmax(0, 1fr); grid-template-rows: auto auto minmax(38mm, auto) auto 1fr; padding: 0; }
.cv-html { background: linear-gradient(to right, var(--background) calc(8mm * var(--zoom)), color-mix(in srgb, var(--accent) 76%, var(--background)) 0 calc(76mm * var(--zoom)), var(--background) 0) 0 0 / 100% var(--sheet-h) repeat-y; }
.cv-body { background: transparent; }
.page::before { content: ""; grid-column: 1 / -1; grid-row: 1 / 4;
  background: linear-gradient(color-mix(in srgb, var(--accent) 76%, var(--background)) 0 0) 8mm 8mm / 68mm 100% no-repeat, var(--accent); }
.banner, .banner .profile, .cols { display: contents; }
.photo { position: absolute; left: 14mm; top: 14mm; width: 56mm; height: 56mm; margin: 0; border: 3mm solid var(--background); }
h1, .headline, .banner > section:not(.profile) { grid-column: 3; min-width: 0; margin: 0; padding: 0 12mm 0 10mm; color: var(--on-accent); overflow-wrap: break-word; }
h1 { grid-row: 1; padding-top: 14mm; font-size: 24pt; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; }
.headline { grid-row: 2; margin-top: 3px; font-size: 12.5pt; letter-spacing: .06em; }
.banner > section:not(.profile) { grid-row: 3; padding-top: 8mm; padding-bottom: 8mm; font-size: 9pt; }
.banner h2 { color: var(--on-accent); }
.contact { grid-column: 2; grid-row: 4; min-width: 0; margin: 0; padding: 9mm 6mm 4mm; font-size: 8.5pt; color: var(--on-accent); overflow-wrap: anywhere; }
.contact li { margin-bottom: 8px; }
.contact a { color: inherit; }
/* A CV without a photo starts its contact at the top of the column. */
.page:not(:has(.photo)) .contact { grid-row: 1 / span 3; align-self: start; padding-top: 16mm; }
.side { grid-column: 2; grid-row: 5; min-width: 0; padding: 5mm 6mm 12mm; color: var(--on-accent); overflow-wrap: anywhere; box-decoration-break: clone; }
.main { grid-column: 3; grid-row: 4 / span 2; min-width: 0; padding: 9mm 12mm 14mm 10mm; }
h2 { font-size: 11.5pt; text-transform: none; letter-spacing: 0; color: var(--text); margin-bottom: 9px; }
.side h2 { color: var(--on-accent); }
.side h2::before { display: none; }
section { margin-bottom: 6mm; }
.side .item { display: grid; margin-bottom: 11px; font-size: 8.5pt; }
.side .item-head { display: contents; }
.side .item-head > span:first-child { grid-row: 1; font-size: 10pt; }
.side .org { grid-row: 2; font-style: normal; }
.side .item-head .dates { grid-row: 3; color: inherit; white-space: normal; }
.side .item .rich { grid-row: 4; }
.side .org a, .side .rich a, .banner .rich a { color: inherit; }
/* Whole entries: the dates span the rows beside them, so a page break would cut title from text. */
.main .item { break-inside: avoid; position: relative; display: grid; grid-template-columns: 22mm minmax(0, 1fr); margin-bottom: 14px; }
.main .item::before { content: ""; position: absolute; left: 22mm; top: 0; bottom: 0; width: 1px; background: color-mix(in srgb, var(--text) 45%, var(--background)); }
.main .item-head { display: contents; }
.main .item-head > span:first-child { grid-column: 2; grid-row: 1; min-width: 0; padding-left: 5mm; font-weight: 700; overflow-wrap: anywhere; }
/* Level with the organisation, below the title: beside the title, the PDF's text would glue them. */
.main .item-head .dates { grid-column: 1; grid-row: 2 / span 2; padding-right: 3mm; font-size: 8.5pt; font-weight: 600; white-space: normal; color: var(--text); }
.main .org { grid-column: 2; grid-row: 2; padding-left: 5mm; font-style: normal; font-size: 9pt; }
.main .item .rich { grid-column: 2; grid-row: 3; padding-left: 5mm; font-size: 8.5pt; }
.skills li { margin-bottom: 8px; font-size: 9.5pt; }
${contactIcons}
${headingIcons}`,
  },
  // Arch: name, contact and history on the left; a tan block with an arch-topped photo over a dark column.
  {
    id: "arch",
    name: "Arch",
    description: "Arched photo over a dark column, timeline of roles.",
    columns: "banner",
    sidebar: ["summary", "education", "skills"],
    skills: "tags",
    defaults: {
      accent: "#222222",
      secondary: "#a9774b",
      link: "#85552f",
      text: "#222222",
      background: "#ffffff",
      font: "Poppins, 'Segoe UI', Arial, sans-serif",
      headerFont: "'Source Serif 4', Georgia, serif",
    },
    css: `
.page { display: grid; grid-template-columns: minmax(0, 1fr) 78mm; grid-template-rows: auto auto minmax(29mm, auto) auto 1fr; padding: 0; }
${sideBg(78, "var(--accent)", true)}
.page::before { content: ""; grid-column: 2; grid-row: 1 / 4; background: linear-gradient(to right, color-mix(in srgb, var(--secondary) 50%, #ffdeb4) 50%, var(--secondary) 0); }
/* Chromium paints the column a hair wider than the grid's in a PDF: the block covers it. */
@media print { .page::before { margin-left: -1mm; } }
.banner, .banner .profile, .cols { display: contents; }
.photo { grid-column: 2; grid-row: 1 / span 3; justify-self: center; align-self: end; width: 44mm; height: 56mm; margin: 20mm 0 0; border-radius: 22mm 22mm 0 0; background: #f4f2ef; }
h1, .headline, .contact { grid-column: 1; min-width: 0; margin: 0; padding: 0 8mm 0 11mm; }
h1 { grid-row: 1; padding-top: 27mm; font: 700 31pt/1.1 var(--font); overflow-wrap: break-word; }
.headline { grid-row: 2; margin-top: 4px; font-size: 12pt; letter-spacing: .06em; }
.contact { grid-row: 3; align-self: start; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3mm 4mm; margin-top: 8mm; font-size: 8.5pt; overflow-wrap: anywhere; }
.contact a { color: inherit; }
/* No photo: no tan block, and the dark column starts at the top. */
.page:not(:has(.photo))::before { display: none; }
.page:not(:has(.photo)) .side { grid-row: 1 / span 5; padding-top: 27mm; }
.side { grid-column: 2; grid-row: 4 / span 2; min-width: 0; padding: 12mm 9mm; color: var(--on-accent); overflow-wrap: anywhere; box-decoration-break: clone; }
.main { grid-column: 1; grid-row: 4 / span 2; min-width: 0; padding: 12mm 8mm 14mm 11mm; box-decoration-break: clone; }
h2 { display: flex; align-items: center; gap: 6mm; margin-bottom: 10px; font-size: 12.5pt; font-weight: 600; letter-spacing: .06em; color: var(--text); }
h2::after { content: ""; flex: 1; height: 1px; background: currentColor; }
.side h2 { color: var(--on-accent); margin-right: -9mm; }
section { margin-bottom: 7mm; }
.side .item { display: grid; margin-bottom: 11px; font-size: 8.5pt; }
.side .item-head { display: contents; }
.side .item-head > span:first-child { grid-row: 1; font-weight: 700; }
.side .org { grid-row: 2; font-style: normal; }
.side .item-head .dates { grid-row: 3; color: inherit; white-space: normal; }
.side .item .rich { grid-row: 4; }
.side .org a, .side .rich a { color: inherit; }
.main .item { position: relative; padding-left: 7mm; margin-bottom: 14px; }
.main .item::before { content: ""; position: absolute; left: 0; top: .4em; width: 9px; height: 9px; border-radius: 50%; background: var(--text); }
.main .item::after { content: ""; position: absolute; left: 4px; top: 1.1em; bottom: -16px; width: 1px; background: var(--text); }
.main .item:last-child::after { display: none; }
/* The dates drop under a long title instead of running into the dark column. */
.main .item-head { flex-wrap: wrap; row-gap: 0; }
.main .item-head > span:first-child { min-width: 0; overflow-wrap: anywhere; }
.main .dates { margin-left: auto; text-align: right; white-space: normal; font-size: 8.5pt; font-style: italic; color: var(--text); }
.main .org { font-style: normal; }
.main .rich { font-size: 9pt; }
${bullets}
.skills li { font-size: 9.5pt; }
${contactIcons}
${boxedIcons}
.contact li[class]::before { width: 4.6mm; height: 4.6mm; margin-right: 2.5mm; vertical-align: -1.2mm; background: var(--accent); }`,
  },
];

export function getTemplate(id: string): Template {
  return templates.find((t) => t.id === id) ?? (templates[0] as Template);
}
