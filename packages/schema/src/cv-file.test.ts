import { expect, test } from "vitest";
import { CV_FILE_VERSION, cvFile, parseCvFile, sampleDoc } from "./index.ts";

const raw = (over: object) =>
  JSON.stringify({ app: "cv-editor", version: 1, title: "t", doc: sampleDoc(), ...over });

test("a CV written to a file reads back the same", () => {
  expect(parseCvFile(cvFile("Mine", sampleDoc()))).toEqual({
    ok: true,
    title: "Mine",
    doc: sampleDoc(),
  });
});

test("a section in neither column is not written", () => {
  const doc = sampleDoc();
  doc.sections.hidden = { type: "text", label: "Old", html: "<p>secret</p>" };
  expect(cvFile("t", doc)).not.toContain("secret");
});

test("a version 1 file as first written still reads", () => {
  const v1 =
    '{"app":"cv-editor","version":1,"title":"Old","doc":{"template":"classic","style":{},"layout":{"main":["s"],"side":[]},"sections":{"s":{"type":"text","label":"Summary","html":"<p>x</p>"}}}}';
  expect(parseCvFile(v1)).toMatchObject({ ok: true, title: "Old" });
});

test.each([
  ["text that is not JSON", "{"],
  ["a value that is not an object", "null"],
  ["another app's data", raw({ app: "other" })],
  ["no version", raw({ version: undefined })],
  ["a bad document", raw({ doc: { template: "classic" } })],
  ["an empty title", raw({ title: "" })],
])("refuses %s as the wrong format", (_, text) => {
  expect(parseCvFile(text)).toEqual({ ok: false, reason: "format" });
});

test("a higher version is reported as newer", () => {
  expect(parseCvFile(raw({ version: CV_FILE_VERSION + 1, doc: {} }))).toEqual({
    ok: false,
    reason: "newer",
  });
});

test("an older version still reads once the app has moved on", () => {
  expect(parseCvFile(raw({ version: 1 }), 2)).toMatchObject({ ok: true, title: "t" });
});
