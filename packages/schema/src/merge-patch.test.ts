import { expect, test } from "vitest";
import { CvDoc, starterDoc } from "./index.ts";
import { diffPatch, mergePatch } from "./merge-patch.ts";

test("RFC 7386 examples", () => {
  expect(mergePatch({ a: "b" }, { a: "c" })).toEqual({ a: "c" });
  expect(mergePatch({ a: "b" }, { b: "c" })).toEqual({ a: "b", b: "c" });
  expect(mergePatch({ a: "b" }, { a: null })).toEqual({});
  expect(mergePatch({ a: [{ b: "c" }] }, { a: [1] })).toEqual({ a: [1] });
  expect(mergePatch({ a: { b: "c" } }, { a: { b: "d", c: null } })).toEqual({ a: { b: "d" } });
  expect(mergePatch(["a"], { a: "b" })).toEqual({ a: "b" });
});

test("diffPatch round-trips through mergePatch", () => {
  const from = starterDoc();
  const to = structuredClone(from);
  to.style.accent = "#aa3300";
  to.layout.side = ["profile"];
  delete (to.sections as Record<string, unknown>).skills;
  const patch = diffPatch(from, to);
  expect(patch).toEqual({
    style: { accent: "#aa3300" },
    layout: { side: ["profile"] },
    sections: { skills: null },
  });
  expect(mergePatch(from, patch)).toEqual(to);
});

test("starter doc is valid, dangling layout ids are not", () => {
  expect(CvDoc.safeParse(starterDoc()).success).toBe(true);
  const bad = starterDoc();
  bad.layout.main.push("missing");
  expect(CvDoc.safeParse(bad).success).toBe(false);
});

test("font stacks cannot carry markup", () => {
  const doc = starterDoc();
  expect(CvDoc.safeParse(doc).success).toBe(true);
  doc.style.font = "'Open Sans', Arial, sans-serif";
  expect(CvDoc.safeParse(doc).success).toBe(true);
  doc.style.font = "</style><img src=x>";
  expect(CvDoc.safeParse(doc).success).toBe(false);
  doc.style.font = "Arial";
  doc.style.headerFont = "a;}";
  expect(CvDoc.safeParse(doc).success).toBe(false);
});
