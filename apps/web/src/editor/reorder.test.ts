import { expect, test } from "vitest";
import { moveItem } from "./Reorder.tsx";

test("moveItem moves an item up, down and to the ends", () => {
  const list = ["a", "b", "c", "d"];
  moveItem(list, 0, 2);
  expect(list).toEqual(["b", "c", "a", "d"]);
  moveItem(list, 3, 0);
  expect(list).toEqual(["d", "b", "c", "a"]);
  moveItem(list, 1, 1);
  expect(list).toEqual(["d", "b", "c", "a"]);
});
