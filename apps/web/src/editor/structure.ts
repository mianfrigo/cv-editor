import type { CvDoc } from "@cv/schema";

const MAX_DATED = 50;
const MAX_SKILLS = 100;
export const MAX_LINKS = 10;

/** An id for a new section or entry. */
export const newId = () => crypto.randomUUID().slice(0, 8);

/** Moves the item at `from` to position `to`, in place. */
export function moveItem<T>(list: T[], from: number, to: number) {
  const [item] = list.splice(from, 1);
  if (item !== undefined) list.splice(to, 0, item);
}

/** Moves a section up or down inside its own column. False when it is already at that end. */
export function moveSection(layout: CvDoc["layout"], key: string, dir: -1 | 1): boolean {
  const col = [layout.main, layout.side].find((c) => c.includes(key));
  if (!col) return false;
  const from = col.indexOf(key);
  const to = from + dir;
  if (to < 0 || to >= col.length) return false;
  moveItem(col, from, to);
  return true;
}

/** The entries of a dated or skills section. */
function entries(doc: CvDoc, section: string) {
  const s = doc.sections[section];
  return s?.type === "dated" || s?.type === "skills" ? s : undefined;
}

export function moveEntry(doc: CvDoc, section: string, item: string, dir: -1 | 1): boolean {
  const s = entries(doc, section);
  const list: { id: string }[] = s?.items ?? [];
  const from = list.findIndex((i) => i.id === item);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= list.length) return false;
  moveItem(list, from, to);
  return true;
}

export function removeEntry(doc: CvDoc, section: string, item: string): boolean {
  const list: { id: string }[] = entries(doc, section)?.items ?? [];
  const at = list.findIndex((i) => i.id === item);
  if (at < 0) return false;
  list.splice(at, 1);
  return true;
}

/** A blank entry at the top of a dated or skills section (most recent first). False at the schema limit. */
export function addEntry(doc: CvDoc, section: string, id: string): boolean {
  const s = entries(doc, section);
  if (s?.type === "dated" && s.items.length < MAX_DATED) {
    s.items.unshift({ id, title: "", org: "", start: "", end: "", html: "" });
    return true;
  }
  if (s?.type === "skills" && s.items.length < MAX_SKILLS) {
    s.items.unshift({ id, name: "", level: 3 });
    return true;
  }
  return false;
}

export function setSkillLevel(doc: CvDoc, section: string, item: string, level: number): boolean {
  const s = doc.sections[section];
  const it = s?.type === "skills" ? s.items.find((i) => i.id === item) : undefined;
  if (!it) return false;
  it.level = Math.min(5, Math.max(0, Math.round(level)));
  return true;
}

/** Appends an empty link to the profile and returns its index, or -1 at the limit. */
export function addLink(doc: CvDoc, section: string): number {
  const s = doc.sections[section];
  if (s?.type !== "profile" || s.links.length >= MAX_LINKS) return -1;
  s.links.push("");
  return s.links.length - 1;
}
