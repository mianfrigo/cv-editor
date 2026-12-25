import { expect, test } from "vitest";
import { diffWords } from "./diff.ts";

test("marks removed and added words, keeps the rest", () => {
  const out = diffWords("Built the weekly report", "Built a weekly report");
  expect(out).toEqual([
    { text: "Built ", kind: "same" },
    { text: "a", kind: "add" },
    { text: "the", kind: "del" },
    { text: " weekly report", kind: "same" },
  ]);
});
