import { expect, test } from "vitest";
import { textToHtml } from "./text.ts";

test("paragraphs, lists and escaping", () => {
  expect(textToHtml("One <b>\n\n- a\n- b")).toBe(
    "<p>One &lt;b&gt;</p><ul><li><p>a</p></li><li><p>b</p></li></ul>",
  );
});
