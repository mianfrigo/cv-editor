import { describe, expect, test } from "vitest";
import { CvDoc, MAX_SECTIONS, starterDoc } from "./index.ts";

const withLayout = (main: string[], side: string[] = []) => ({
  ...starterDoc(),
  layout: { main, side },
});

const withSections = (count: number) => {
  const sections = Object.fromEntries(
    Array.from({ length: count }, (_, i) => [`s${i}`, { type: "text", label: "Note", html: "" }]),
  );
  return { ...starterDoc(), sections, layout: { main: Object.keys(sections), side: [] } };
};

describe("CvDoc layout", () => {
  test("a section listed twice is rejected", () => {
    expect(CvDoc.safeParse(withLayout(["summary", "summary"])).success).toBe(false);
  });

  test("a section listed in both columns is rejected", () => {
    expect(CvDoc.safeParse(withLayout(["summary"], ["summary"])).success).toBe(false);
  });

  test("an inherited object name is not a section", () => {
    expect(CvDoc.safeParse(withLayout(["constructor"])).success).toBe(false);
  });

  test("the size of a whole document is capped", () => {
    const item = { id: "i", title: "", org: "", start: "", end: "", html: "x".repeat(20_000) };
    const items = Array.from({ length: 30 }, () => item);
    const doc = {
      ...starterDoc(),
      sections: { work: { type: "dated", label: "Work", items } },
      layout: { main: ["work"], side: [] },
    };
    expect(CvDoc.safeParse(doc).success).toBe(false);
  });

  test("the number of sections is capped", () => {
    expect(CvDoc.safeParse(withSections(MAX_SECTIONS)).success).toBe(true);
    expect(CvDoc.safeParse(withSections(MAX_SECTIONS + 1)).success).toBe(false);
  });
});
