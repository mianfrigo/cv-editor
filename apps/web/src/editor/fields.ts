import type { CvDoc } from "@cv/schema";
import { MAX_LINKS } from "./structure.ts";

/** Where a piece of text lives in the document: a section, optionally one of its entries, and the field. */
export type FieldRef = { section: string; item?: string; field: string };

const PROFILE_FIELDS = ["fullName", "headline", "email", "phone", "location"];
const DATED_FIELDS = ["title", "org", "start", "end", "html", "orgUrl"];
const link = (field: string) => /^link:(\d+)$/.exec(field)?.[1];

/** The object that holds the field and the key to use, or nothing when the reference does not resolve. */
function holder(
  doc: CvDoc,
  ref: FieldRef,
): { obj: Record<string, unknown>; key: string } | undefined {
  const s = doc.sections[ref.section];
  if (!s) return;
  const { item, field } = ref;
  if (!item) {
    if (s.type === "profile")
      return PROFILE_FIELDS.includes(field) ? { obj: s, key: field } : undefined;
    if (field === "label") return { obj: s, key: field };
    return s.type === "text" && field === "html" ? { obj: s, key: field } : undefined;
  }
  if (s.type === "dated") {
    const it = s.items.find((i) => i.id === item);
    return it && DATED_FIELDS.includes(field) ? { obj: it, key: field } : undefined;
  }
  if (s.type === "skills") {
    const it = s.items.find((i) => i.id === item);
    return it && field === "name" ? { obj: it, key: field } : undefined;
  }
}

export function readField(doc: CvDoc, ref: FieldRef): string | undefined {
  const index = link(ref.field);
  const s = doc.sections[ref.section];
  if (index !== undefined)
    return s?.type === "profile" && !ref.item ? s.links[Number(index)] : undefined;
  const h = holder(doc, ref);
  return h ? String(h.obj[h.key] ?? "") : undefined;
}

/** Sets a field in place. False, and no change, when the reference does not resolve. */
export function writeField(doc: CvDoc, ref: FieldRef, value: string): boolean {
  const index = link(ref.field);
  if (index !== undefined) {
    const s = doc.sections[ref.section];
    const i = Number(index);
    if (s?.type !== "profile" || ref.item || i >= MAX_LINKS) return false;
    while (s.links.length < i) s.links.push("");
    s.links[i] = value;
    return true;
  }
  const h = holder(doc, ref);
  if (!h) return false;
  h.obj[h.key] = value;
  return true;
}

/** Text typed or pasted into a one-line field: line breaks become spaces, cut to the schema limit. */
export function cleanText(raw: string, max = 200): string {
  return raw.replace(/[\r\n\t\u2028\u2029]+/g, " ").slice(0, max);
}

/** Drops links that were left empty. Done when the user leaves a link, never while typing. */
export function pruneLinks(doc: CvDoc, section: string): void {
  const s = doc.sections[section];
  if (s?.type === "profile") s.links = s.links.filter(Boolean);
}
