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
    return `${open}<span class="ring" role="img" aria-label="${i.level} of 5">${i.level}</span>${name}</li>`;
  if (mode === "bars")
    return `${open}${name}<span class="bar" role="img" aria-label="${i.level} of 5"><i style="width:${i.level * 20}%"></i></span></li>`;
  return `${open}${name}<span class="dots" aria-label="${i.level} of 5">${"●".repeat(i.level)}${"○".repeat(5 - i.level)}</span></li>`;
}
