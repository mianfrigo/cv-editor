import { sampleDoc } from "@cv/schema";
import { expect, test } from "vitest";
import { cleanText, type FieldRef, pruneLinks, readField, writeField } from "./fields.ts";

const refs: [FieldRef, string][] = [
  [{ section: "profile", field: "fullName" }, "Ada Lovelace"],
  [{ section: "profile", field: "headline" }, "Mathematician"],
  [{ section: "profile", field: "email" }, "ada@example.com"],
  [{ section: "profile", field: "phone" }, "123"],
  [{ section: "profile", field: "location" }, "London"],
  [{ section: "profile", field: "link:0" }, "ada.dev"],
  [{ section: "summary", field: "label" }, "About"],
  [{ section: "summary", field: "html" }, "<p>Hi</p>"],
  [{ section: "experience", field: "label" }, "Work"],
  [{ section: "experience", item: "exp1", field: "title" }, "Lead"],
  [{ section: "experience", item: "exp1", field: "org" }, "Acme"],
  [{ section: "experience", item: "exp1", field: "start" }, "2020"],
  [{ section: "experience", item: "exp1", field: "end" }, "2021"],
  [{ section: "experience", item: "exp1", field: "html" }, "<p>Did</p>"],
  [{ section: "experience", item: "exp1", field: "orgUrl" }, "acme.com"],
  [{ section: "skills", field: "label" }, "Tools"],
  [{ section: "skills", item: "sk1", field: "name" }, "Rust"],
];

test("every field writes and reads back", () => {
  const doc = sampleDoc();
  for (const [ref, value] of refs) {
    expect(writeField(doc, ref, value), JSON.stringify(ref)).toBe(true);
    expect(readField(doc, ref), JSON.stringify(ref)).toBe(value);
  }
});

test("a link index past the end pads with empty links; the tenth link is the last", () => {
  const doc = sampleDoc();
  expect(writeField(doc, { section: "profile", field: "link:2" }, "x.io")).toBe(true);
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("sample changed");
  expect(profile.links).toEqual(["example.com/jordan", "", "x.io"]);
  expect(writeField(doc, { section: "profile", field: "link:10" }, "no")).toBe(false);
});

test("a reference that does not resolve changes nothing", () => {
  const doc = sampleDoc();
  const before = structuredClone(doc);
  for (const ref of [
    { section: "nope", field: "label" },
    { section: "experience", item: "missing", field: "title" },
    { section: "experience", item: "exp1", field: "name" },
    { section: "profile", field: "label" },
    { section: "summary", item: "exp1", field: "html" },
    { section: "experience", field: "html" },
  ]) {
    expect(writeField(doc, ref, "x"), JSON.stringify(ref)).toBe(false);
    expect(readField(doc, ref), JSON.stringify(ref)).toBeUndefined();
  }
  expect(doc).toEqual(before);
});

test("cleanText makes one plain line within the schema limit", () => {
  expect(cleanText("a\r\nb\tc\u2028d")).toBe("a b c d");
  expect(cleanText("x".repeat(300))).toHaveLength(200);
  expect(cleanText("trailing ")).toBe("trailing ");
});

test("pruneLinks drops the empty links and keeps the order", () => {
  const doc = sampleDoc();
  const profile = doc.sections.profile;
  if (profile?.type !== "profile") throw new Error("sample changed");
  profile.links = ["a", "", "b", ""];
  pruneLinks(doc, "profile");
  expect(profile.links).toEqual(["a", "b"]);
});
