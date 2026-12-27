import { type CvDoc, FONT_PATTERN, PAGE_SIZES, PHOTO_PATTERN, type Section } from "@cv/schema";

import { renderSectionEdit } from "./edit.ts";
import { fontLinks, fontsHref } from "./fonts.ts";
import { esc, skill, webHref } from "./markup.ts";
import { getTemplate, type Template, templates } from "./templates.ts";

export { FONTS, fontsHref } from "./fonts.ts";
export { esc, webHref } from "./markup.ts";
export { getTemplate, type Template, templates };

const base = `
* { box-sizing: border-box; }
.cv-html, .cv-body { margin: 0; }
.cv-body { font-family: var(--font); color: var(--text); background: var(--background);
  font-size: var(--size); line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* Screening systems read the PDF's text: word spacing keeps some web fonts from gluing words. */
.page { width: var(--page-w); min-height: var(--page-h); zoom: var(--zoom); padding: 16mm; word-spacing: .04em; }
h1 { font-family: var(--header-font); font-size: 22pt; margin: 0; line-height: 1.1; }
h2 { font-family: var(--header-font); font-size: 10pt; text-transform: uppercase; letter-spacing: .06em; color: var(--accent); margin: 0 0 6px; }
/* Positioned, so the PDF writes every section in document order, after any positioned entry before it. */
section { position: relative; margin-bottom: 16px; }
h2 { break-after: avoid; }
.page, .main, .cols { box-decoration-break: clone; }
.item-head { break-inside: avoid; }
.item-head, .org { break-after: avoid; }
.skills li, .rich li { break-inside: avoid; }
.item, .rich { orphans: 2; widows: 2; }
.headline { font-size: 12pt; margin-top: 4px; }
.contact { list-style: none; padding: 0; margin: 8px 0 0; font-size: 9.5pt; }
.item { margin-bottom: 10px; }
.item-head { display: flex; justify-content: space-between; gap: 12px; font-weight: 600; }
.dates { font-weight: 400; white-space: nowrap; color: var(--secondary); }
.org { font-style: italic; }
.org a { color: var(--link); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
.rich p { margin: 4px 0; } .rich ul { margin: 4px 0; padding-left: 18px; }
.skills { list-style: none; padding: 0; margin: 0; }
.skills li { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.photo { display: block; width: 28mm; height: 28mm; border-radius: 50%; object-fit: cover; margin-bottom: 8px; }
.dots { color: var(--accent); white-space: nowrap; flex: 1 0 auto; text-align: right; }
.dots i { display: inline-block; width: .44em; height: .44em; margin-left: .24em; border: 1px solid currentColor; border-radius: 50%; }
.dots i:first-child { margin-left: 0; }
.dots i.on { background: currentColor; }
.ring svg { width: .6em; height: .9em; fill: none; stroke: currentColor; stroke-width: 1.9; }
/* Bars sit under the name, so every row looks the same however long the name is. */
.skills.bars li { display: block; margin-bottom: 8px; }
.skills li:has(> .dots) { flex-wrap: wrap; row-gap: 3px; }
.skills li:has(> .dots) > :first-child { flex: 999 1 0; min-width: min-content; overflow-wrap: break-word; }
.skills.rings li > :last-child { min-width: 0; overflow-wrap: break-word; }
/* Dots stay beside the name unless the name is too long to share the row. */
.bar { display: block; width: 100%; margin-top: 3px; height: 4px; border-radius: 2px; background: color-mix(in srgb, var(--text) 14%, transparent); overflow: hidden; }
.bar i { display: block; height: 100%; border-radius: 2px; background: var(--accent); }
a { text-decoration: none; }
.contact a { color: var(--link); }
`;

/** Every style token as a concrete value: the document's choice, else the template's default, else derived. */
export function resolveStyle(doc: Pick<CvDoc, "template" | "style">) {
  const t = getTemplate(doc.template);
  const s = { ...t.defaults, ...doc.style };
  return {
    accent: s.accent,
    text: s.text,
    background: s.background,
    font: s.font,
    headerFont: s.headerFont ?? s.font,
    secondary: s.secondary ?? mix(s.text, s.background, 0.62),
    link: s.link ?? s.accent,
    fontSize: s.fontSize ?? 14,
    pageNumbers: s.pageNumbers ?? false,
    pageSize: s.pageSize ?? "a4",
  };
}

/** `a` blended over `b`, as a hex colour. `t` is the share of `a`. */
function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) * t + ch(b, i) * (1 - t))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** What a section is, to a template that places sections. The built-in ones go by their key. */
function kindOf(key: string, s: Section | undefined): string {
  if (s?.type === "profile" || s?.type === "skills") return s.type;
  if (key === "summary" && s?.type === "text") return "summary";
  if (key === "education" && s?.type === "dated") return "education";
  return "";
}

/**
 * The section keys the template draws in its header, side and main columns, in order. A template
 * that names no sidebar draws the CV's saved columns. The CV is never changed.
 */
export function placeSections(doc: Pick<CvDoc, "layout" | "sections">, t: Template) {
  if (!t.sidebar)
    return { header: [] as string[], side: [...doc.layout.side], main: [...doc.layout.main] };
  const keys = [...doc.layout.main, ...doc.layout.side];
  const of = (kinds: string[]) => keys.filter((k) => kinds.includes(kindOf(k, doc.sections[k])));
  const header = [...of(["profile"]), ...of(t.header ?? [])];
  const side = of(t.sidebar);
  return { header, side, main: keys.filter((k) => !header.includes(k) && !side.includes(k)) };
}

/** The pieces of a rendered CV: the CSS, the page markup and the font links, kept apart. */
export type RenderParts = {
  lang: string;
  /** `<link>` tags for the web fonts, for a standalone document. */
  links: string;
  /** The same fonts as one stylesheet address (null for system fonts), for a page that hosts the CV. */
  fontsHref: string | null;
  css: string;
  body: string;
};

/** `shadow` wraps the page the way a standalone document wraps it, for showing the CV inside a shadow root. */
export type RenderOptions = {
  shadow?: boolean;
  /** Mark the page up for editing in place (fields, placeholders, add boxes). Not for printing. */
  edit?: boolean;
};

/** Render a CV as separate CSS and markup. `renderCv` joins them into a document. */
export function renderParts(doc: CvDoc, opts: RenderOptions = {}): RenderParts {
  const t = getTemplate(doc.template);
  const style = { ...t.defaults, ...doc.style };
  // Stored documents may predate the schema check, so never let a bad stack reach the CSS.
  const safe = (f: string | undefined, fallback: string) =>
    f && FONT_PATTERN.test(f) ? f : fallback;
  style.font = safe(style.font, t.defaults.font);
  style.headerFont = safe(style.headerFont, style.font);
  const secondary = style.secondary ?? "color-mix(in srgb, var(--text) 62%, var(--background))";
  const vars = `:host,:root{--accent:${style.accent};--text:${style.text};--background:${style.background};--font:${style.font};--header-font:${style.headerFont ?? style.font};--secondary:${secondary};--link:${style.link ?? "var(--accent)"};--size:${style.fontSize ?? 14}px;--on-accent:${onAccent(style.accent)};${t.highlight ? `--highlight:${contrast(t.highlight, style.accent) >= 4.5 ? t.highlight : "var(--on-accent)"};` : ""}}`;
  const paper = PAGE_SIZES[style.pageSize ?? "a4"];
  const mm = (n: number) => `${+(n / paper.scale).toFixed(2)}mm`;
  const page = `@page{size:${paper.w}mm ${paper.h}mm;margin:0}:host,:root{--zoom:${paper.scale};--sheet-h:${paper.h}mm;--page-w:${mm(paper.w)};--page-h:${mm(paper.h)}}`;
  const numbers = style.pageNumbers ? pageNumbers(secondary, mm(paper.h - 10)) : "";
  const links = fontLinks([style.font, style.headerFont ?? style.font]);
  const list = (keys: string[]) =>
    keys
      .map((k) =>
        doc.sections[k]
          ? tag(k, (opts.edit ? renderSectionEdit : renderSection)(doc.sections[k], t))
          : "",
      )
      .join("");

  const isProfile = (k: string) => doc.sections[k]?.type === "profile";
  const all = [...doc.layout.side, ...doc.layout.main];
  let body: string;
  if (t.columns === "split") {
    body = `<aside class="side">${list(doc.layout.side)}</aside><main class="main">${list(doc.layout.main)}</main>`;
  } else if (t.sidebar) {
    const p = placeSections(doc, t);
    body = `<header class="banner">${list(p.header)}</header><div class="cols"><aside class="side">${list(p.side)}</aside><main class="main">${list(p.main)}</main></div>`;
  } else if (t.columns === "banner") {
    // Profile goes in the header wherever it was placed; the rest keeps its column.
    body = `<header class="banner">${list(all.filter(isProfile))}</header><div class="cols"><main class="main">${list(doc.layout.main.filter((k) => !isProfile(k)))}</main><aside class="side">${list(doc.layout.side.filter((k) => !isProfile(k)))}</aside></div>`;
  } else {
    body = list([
      ...doc.layout.side.filter(isProfile),
      ...doc.layout.main,
      ...doc.layout.side.filter((k) => !isProfile(k)),
    ]);
  }

  const css = `${vars}${page}${base}${t.css}${numbers}`;
  const pageHtml = `<div class="page">${body}</div>`;
  return {
    lang: doc.language ?? "en",
    links,
    fontsHref: fontsHref([style.font, style.headerFont ?? style.font]),
    css: opts.shadow
      ? `:host{all:initial;display:flow-root}.cv-html,.cv-body{display:flow-root}${css}`
      : css,
    body: opts.shadow
      ? `<div class="cv-html"><div class="cv-body">${pageHtml}</div></div>`
      : pageHtml,
  };
}

/** Render a CV to a complete HTML document. Used by the PDF and the thumbnails. */
export function renderCv(doc: CvDoc, title = "CV"): string {
  const p = renderParts(doc);
  return `<!doctype html><html lang="${p.lang}" class="cv-html"><head><meta charset="utf-8"><title>${esc(title)}</title>${p.links}<style>${p.css}</style></head><body class="cv-body">${p.body}</body></html>`;
}

/** Marks a section with its key so the editor can highlight the one being edited. */
function tag(key: string, html: string): string {
  return html.replace("<section", `<section data-s="${esc(key)}"`);
}

function renderSection(s: Section, t: Template): string {
  switch (s.type) {
    case "profile": {
      // Each item says what it is, so a template can draw its icon.
      const contact = [
        ["email", s.email],
        ["phone", s.phone],
        ["location", s.location],
        ...s.links.map((l) => ["link", l]),
      ].filter((c): c is [string, string] => !!c[1]);
      // Decorative: the name next to it already says who this is, so ATS and screen readers skip it.
      const photo =
        s.photo && PHOTO_PATTERN.test(s.photo) ? `<img class="photo" src="${s.photo}" alt="">` : "";
      return `<section class="profile">${photo}<h1>${esc(s.fullName)}</h1><div class="headline">${esc(s.headline)}</div><ul class="contact">${contact.map(([kind, c]) => `<li class="c-${kind}">${contactItem(c)}</li>`).join("")}</ul></section>`;
    }
    case "text":
      return `<section><h2>${esc(s.label)}</h2><div class="rich">${s.html}</div></section>`;
    case "dated":
      if (s.items.length === 0) return "";
      return `<section><h2>${esc(s.label)}</h2>${s.items
        .map(
          (i) =>
            `<div class="item"><div class="item-head"><span>${esc(i.title)}</span><span class="dates">${esc([i.start, i.end].filter(Boolean).join(" – "))}</span></div><div class="org">${orgName(i.org, i.orgUrl)}</div><div class="rich">${i.html}</div></div>`,
        )
        .join("")}</section>`;
    case "skills":
      if (s.items.length === 0) return "";
      return `<section><h2>${esc(s.label)}</h2><ul class="skills ${t.skills}">${s.items
        .map((i) => skill(i, t.skills))
        .join("")}</ul></section>`;
  }
}

/** One `@` with text before it, no spaces, and a dot with text on both sides in the domain. Linear time. */
function isEmail(c: string): boolean {
  const at = c.indexOf("@");
  const domain = c.slice(at + 1);
  return at > 0 && !/\s/.test(c) && !domain.includes("@") && domain.slice(1, -1).includes(".");
}

/** Emails and web addresses become links (styled by the Link colour); anything else stays text. */
function contactItem(c: string): string {
  if (isEmail(c)) return `<a href="mailto:${esc(c)}">${esc(c)}</a>`;
  const href = webHref(c);
  return href ? `<a href="${esc(href)}">${esc(c)}</a>` : esc(c);
}

/** The organisation name, linked when it has a usable address. */
function orgName(org: string, url = ""): string {
  const href = org && webHref(url);
  return href ? `<a href="${esc(href)}">${esc(org)}</a>` : esc(org);
}

/**
 * Numbered pages keep a strip free under the content, where `pageFooter` prints; the preview shows a
 * "1" on the sheet.
 */
function pageNumbers(color: string, printHeight: string): string {
  return `
@page { margin: 0 0 10mm; }
.cv-html { background-color: var(--background); }
@media print { :host,:root { --page-h: ${printHeight}; } }
@media screen { .page { position: relative; } .page::after { content: "1"; position: absolute; left: 0; right: 0; bottom: 4mm; text-align: center; font-size: 8pt; color: ${color}; } }`;
}

/**
 * The footer the printer draws on each page of a numbered CV; undefined when the document asks for
 * none. Not a CSS margin box: Chromium writes that before the page's content, so a parser would read
 * "1" before the name.
 */
export function pageFooter(doc: Pick<CvDoc, "template" | "style">): string | undefined {
  const s = resolveStyle(doc);
  if (!s.pageNumbers) return undefined;
  return `<div style="width:100%;text-align:center;font:8pt Arial,sans-serif;color:${esc(s.secondary)};-webkit-print-color-adjust:exact"><span class="pageNumber"></span></div>`;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = (v ?? 0) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio of two `#rrggbb` colours. */
function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** White or near-black, whichever reads better on the accent colour. */
function onAccent(hex: string): string {
  const l = luminance(hex);
  const dark = 0.007; // luminance of #111827, about
  return 1.05 / (l + 0.05) >= (l + 0.05) / (dark + 0.05) ? "#ffffff" : "#111827";
}
