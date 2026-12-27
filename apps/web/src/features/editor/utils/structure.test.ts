import { getTemplate, placeSections } from "@cv/render";
import { type DatedItem, sampleDoc } from "@cv/schema";
import { expect, test } from "vitest";
import {
  addEntry,
  addLink,
  moveEntry,
  moveItem,
  moveSection,
  removeEntry,
  setSkillLevel,
} from "./structure.ts";

const ids = (doc: ReturnType<typeof sampleDoc>, key: string) => {
  const s = doc.sections[key];
  return s && s.type !== "profile" && s.type !== "text" ? s.items.map((i) => i.id) : [];
};

test("moveItem moves an item up, down and to the ends", () => {
  const list = ["a", "b", "c", "d"];
  moveItem(list, 0, 2);
  expect(list).toEqual(["b", "c", "a", "d"]);
  moveItem(list, 3, 0);
  expect(list).toEqual(["d", "b", "c", "a"]);
  moveItem(list, 1, 1);
  expect(list).toEqual(["d", "b", "c", "a"]);
});

test("sections move within their own column and stop at the ends", () => {
  const doc = sampleDoc();
  const { layout } = doc;
  expect(moveSection(doc, "summary", -1)).toBe(false);
  expect(moveSection(doc, "summary", 1)).toBe(true);
  expect(layout.main).toEqual(["experience", "summary", "education"]);
  expect(moveSection(doc, "skills", 1)).toBe(false);
  expect(moveSection(doc, "skills", -1)).toBe(true);
  expect(layout.side).toEqual(["skills", "profile"]);
  expect(moveSection(doc, "nope", 1)).toBe(false);
});

test("moving a section follows the column the template draws it in", () => {
  const doc = { ...sampleDoc(), template: "harbour" };
  const side = () => placeSections(doc, getTemplate(doc.template)).side;
  expect(side()).toEqual(["education", "skills"]);
  expect(moveSection(doc, "education", -1)).toBe(false);
  expect(moveSection(doc, "profile", 1)).toBe(false);
  expect(moveSection(doc, "skills", -1)).toBe(true);
  expect(side()).toEqual(["skills", "education"]);
});

test("entries move and stop at the ends", () => {
  const doc = sampleDoc();
  expect(moveEntry(doc, "experience", "exp1", -1)).toBe(false);
  expect(moveEntry(doc, "experience", "exp1", 1)).toBe(true);
  expect(ids(doc, "experience")).toEqual(["exp2", "exp1", "exp3"]);
  expect(moveEntry(doc, "experience", "exp3", 1)).toBe(false);
  expect(moveEntry(doc, "experience", "missing", 1)).toBe(false);
  expect(moveEntry(doc, "skills", "sk6", 1)).toBe(false);
  expect(moveEntry(doc, "skills", "sk6", -1)).toBe(true);
});

test("removing the last entry leaves an empty list", () => {
  const doc = sampleDoc();
  expect(removeEntry(doc, "education", "edu1")).toBe(true);
  expect(ids(doc, "education")).toEqual([]);
  expect(removeEntry(doc, "education", "edu1")).toBe(false);
  expect(removeEntry(doc, "summary", "x")).toBe(false);
});

test("a new entry goes first, blank, with the given id", () => {
  const doc = sampleDoc();
  expect(addEntry(doc, "experience", "n1")).toBe(true);
  const first = doc.sections.experience;
  if (first?.type !== "dated") throw new Error("sample changed");
  expect(first.items[0]).toEqual({ id: "n1", title: "", org: "", start: "", end: "", html: "" });
  expect(addEntry(doc, "skills", "n2")).toBe(true);
  const skills = doc.sections.skills;
  if (skills?.type !== "skills") throw new Error("sample changed");
  expect(skills.items[0]).toEqual({ id: "n2", name: "", level: 3 });
  expect(addEntry(doc, "summary", "n3")).toBe(false);
});

test("a full section takes no more entries", () => {
  const doc = sampleDoc();
  const exp = doc.sections.experience;
  if (exp?.type !== "dated") throw new Error("sample changed");
  const item: DatedItem = { id: "", title: "", org: "", start: "", end: "", html: "" };
  exp.items = Array.from({ length: 50 }, (_, i) => ({ ...item, id: `e${i}` }));
  expect(addEntry(doc, "experience", "one-too-many")).toBe(false);
  expect(exp.items).toHaveLength(50);
});

test("skill levels are whole numbers from 0 to 5", () => {
  const doc = sampleDoc();
  const level = () => {
    const s = doc.sections.skills;
    return s?.type === "skills" ? s.items[0]?.level : undefined;
  };
  setSkillLevel(doc, "skills", "sk1", 7);
  expect(level()).toBe(5);
  setSkillLevel(doc, "skills", "sk1", -2);
  expect(level()).toBe(0);
  setSkillLevel(doc, "skills", "sk1", 2.6);
  expect(level()).toBe(3);
  expect(setSkillLevel(doc, "skills", "missing", 1)).toBe(false);
});

test("a new link is appended, up to ten", () => {
  const doc = sampleDoc();
  expect(addLink(doc, "profile")).toBe(1);
  for (let i = 2; i < 10; i++) expect(addLink(doc, "profile")).toBe(i);
  expect(addLink(doc, "profile")).toBe(-1);
});
