import type { CvDoc, Section, StyleTokens } from "@cv/schema";

/** A template is data: default style tokens, a column layout and its CSS. */
export type Template = {
  id: string;
  name: string;
  columns: "single" | "split";
  defaults: StyleTokens;
  css: string;
};

const base = `
* { box-sizing: border-box; }
@page { size: A4; margin: 0; }
html, body { margin: 0; }
body { font-family: var(--font); color: var(--text); background: var(--background);
  font-size: var(--size); line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 210mm; min-height: 297mm; padding: 16mm; }
h1 { font-size: 22pt; margin: 0; line-height: 1.1; }
h2 { font-size: 10pt; text-transform: uppercase; letter-spacing: .12em; color: var(--accent); margin: 0 0 6px; }
section { margin-bottom: 16px; break-inside: avoid; }
.headline { font-size: 12pt; margin-top: 4px; }
.contact { list-style: none; padding: 0; margin: 8px 0 0; font-size: 9.5pt; }
.item { margin-bottom: 10px; }
.item-head { display: flex; justify-content: space-between; gap: 12px; font-weight: 600; }
.dates { font-weight: 400; white-space: nowrap; opacity: .75; }
.org { font-style: italic; }
.rich p { margin: 4px 0; } .rich ul { margin: 4px 0; padding-left: 18px; }
.skills { list-style: none; padding: 0; margin: 0; }
.skills li { display: flex; justify-content: space-between; margin-bottom: 4px; }
.dots { color: var(--accent); letter-spacing: 2px; }
a { color: inherit; }
`;

export const templates: Template[] = [
  {
    id: "classic",
    name: "Classic",
    columns: "single",
    defaults: { accent: "#1f5f8b", text: "#1d1d1f", background: "#ffffff", font: "Georgia, serif" },
    css: `
.profile { border-bottom: 2px solid var(--accent); padding-bottom: 10px; }
.profile .contact { display: flex; flex-wrap: wrap; gap: 4px 16px; }`,
  },
  {
    id: "split",
    name: "Split",
    columns: "split",
    defaults: {
      accent: "#0f766e",
      text: "#1f2937",
      background: "#ffffff",
      font: "'Segoe UI', Helvetica, Arial, sans-serif",
    },
    css: `
.page { display: grid; grid-template-columns: 68mm 1fr; padding: 0; }
.side { background: color-mix(in srgb, var(--accent) 10%, var(--background)); padding: 16mm 8mm; }
.main { padding: 16mm 12mm; }`,
  },
];

export function getTemplate(id: string): Template {
  return templates.find((t) => t.id === id) ?? (templates[0] as Template);
}

/** Render a CV to a complete HTML document. Used by the browser preview and the PDF. */
export function renderCv(doc: CvDoc, title = "CV"): string {
  const t = getTemplate(doc.template);
  const style = { ...t.defaults, ...doc.style };
  const vars = `:root{--accent:${style.accent};--text:${style.text};--background:${style.background};--font:${style.font};--size:${style.fontSize ?? 14}px;}`;
  const list = (keys: string[]) =>
    keys.map((k) => (doc.sections[k] ? tag(k, renderSection(doc.sections[k])) : "")).join("");

  const body =
    t.columns === "split"
      ? `<aside class="side">${list(doc.layout.side)}</aside><main class="main">${list(doc.layout.main)}</main>`
      : list([
          ...doc.layout.side.filter((k) => doc.sections[k]?.type === "profile"),
          ...doc.layout.main,
          ...doc.layout.side.filter((k) => doc.sections[k]?.type !== "profile"),
        ]);

  return `<!doctype html><html lang="${doc.language ?? "en"}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${vars}${base}${t.css}</style></head><body><div class="page">${body}</div></body></html>`;
}

/** Marks a section with its key so the editor can highlight the one being edited. */
function tag(key: string, html: string): string {
  return html.replace("<section", `<section data-s="${esc(key)}"`);
}

function renderSection(s: Section): string {
  switch (s.type) {
    case "profile": {
      const contact = [s.email, s.phone, s.location, ...s.links].filter(Boolean);
      return `<section class="profile"><h1>${esc(s.fullName)}</h1><div class="headline">${esc(s.headline)}</div><ul class="contact">${contact.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>`;
    }
    case "text":
      return `<section><h2>${esc(s.label)}</h2><div class="rich">${s.html}</div></section>`;
    case "dated":
      if (s.items.length === 0) return "";
      return `<section><h2>${esc(s.label)}</h2>${s.items
        .map(
          (i) =>
            `<div class="item"><div class="item-head"><span>${esc(i.title)}</span><span class="dates">${esc([i.start, i.end].filter(Boolean).join(" – "))}</span></div><div class="org">${esc(i.org)}</div><div class="rich">${i.html}</div></div>`,
        )
        .join("")}</section>`;
    case "skills":
      if (s.items.length === 0) return "";
      return `<section><h2>${esc(s.label)}</h2><ul class="skills">${s.items
        .map(
          (i) =>
            `<li><span>${esc(i.name)}</span><span class="dots" aria-label="${i.level} of 5">${"●".repeat(i.level)}${"○".repeat(5 - i.level)}</span></li>`,
        )
        .join("")}</ul></section>`;
  }
}

function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}
