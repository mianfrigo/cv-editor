import type { SkillItem } from "@cv/schema";
import type { Template } from "./templates.ts";

export function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}

/** An http(s) address, with https:// added when missing; null for anything else (never javascript:). */
export function webHref(url: string): string | null {
  const u = url.trim();
  if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(u)) return null;
  return /^https?:/i.test(u) ? u : `https://${u}`;
}

/** Stroke paths for the levels 0 to 5, drawn so that the numbers stay out of the PDF's text. */
const DIGITS = [
  "M4 1.2C.6 1.2.6 11 4 11S7.4 1.2 4 1.2Z",
  "M2 3.4 4.8 1.2V11",
  "M1.3 3.4C1.5.4 6.7.4 6.7 3.4C6.7 5.6 3 7.6 1.4 11H7",
  "M1.4 2.2C3 .5 6.6 1 6.6 3.5C6.6 5.2 5 5.9 3.2 5.9C5.2 5.9 6.9 6.8 6.9 8.6C6.9 11.3 2.8 11.8 1.1 9.8",
  "M5.5 11V1.2L1 8.2H7.4",
  "M6.4 1.2H2L1.5 6C3 4.8 6.8 4.7 6.8 8C6.8 11.5 2.6 11.8 1.2 10",
];
const digit = (n: number) =>
  `<svg viewBox="0 0 8 12" aria-hidden="true"><path d="${DIGITS[n] ?? ""}"/></svg>`;

/**
 * One skill row. `name` is the markup for the name (the editor passes an editable field) and `open`
 * is the opening `<li>` tag; both default to what the printed page uses.
 */
export function skill(
  i: SkillItem,
  mode: Template["skills"],
  name = mode === "tags" ? esc(i.name) : `<span>${esc(i.name)}</span>`,
  open = "<li>",
): string {
  if (mode === "tags") return `${open}${name}</li>`;
  if (mode === "rings")
    return `${open}<span class="ring" role="img" aria-label="${i.level} of 5">${digit(i.level)}</span>${name}</li>`;
  if (mode === "bars")
    return `${open}${name}<span class="bar" role="img" aria-label="${i.level} of 5"><i style="width:${i.level * 20}%"></i></span></li>`;
  // Drawn, not typed: ●○ characters would end up in the PDF's text.
  const dots = '<i class="on"></i>'.repeat(i.level) + "<i></i>".repeat(5 - i.level);
  return `${open}${name}<span class="dots" role="img" aria-label="${i.level} of 5">${dots}</span></li>`;
}
