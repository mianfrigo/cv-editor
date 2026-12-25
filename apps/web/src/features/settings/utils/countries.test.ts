import { expect, test } from "vitest";
import { COUNTRIES } from "./countries.ts";

test("every country has a name, listed once, in order", () => {
  expect(COUNTRIES).toHaveLength(249);
  expect(new Set(COUNTRIES).size).toBe(249);
  expect(COUNTRIES.filter((name) => /^[A-Z]{2}$/.test(name))).toEqual([]);
  expect(COUNTRIES).toEqual([...COUNTRIES].sort((a, b) => a.localeCompare(b, "en")));
  expect(COUNTRIES).toEqual(expect.arrayContaining(["Germany", "Portugal", "United States"]));
});
