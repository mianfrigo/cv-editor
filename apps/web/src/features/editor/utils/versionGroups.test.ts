import { expect, test } from "vitest";
import { groupVersions } from "./versionGroups.ts";

// Local times, so the results do not depend on the machine's time zone. Months count from 0.
const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month, day, hour).toISOString();

const groups = (now: string, ...times: string[]) =>
  groupVersions(
    times.map((createdAt) => ({ createdAt })),
    new Date(now),
  ).map((g) => [g.label, g.items.length]);

// Wednesday 23 December 2026.
const WEDNESDAY = at(2026, 11, 23);

test("versions group by today, yesterday, this week, month and year", () => {
  expect(
    groups(
      WEDNESDAY,
      at(2026, 11, 23, 9),
      at(2026, 11, 23, 0),
      at(2026, 11, 22, 23),
      at(2026, 11, 21), // Monday
      at(2026, 11, 20), // Sunday: last week
      at(2026, 11, 1),
      at(2026, 7, 14),
      at(2025, 11, 31),
      at(2025, 2, 2),
      at(2024, 5, 9),
    ),
  ).toEqual([
    ["Today", 2],
    ["Yesterday", 1],
    ["This week", 1],
    ["December", 2],
    ["August", 1],
    ["2025", 2],
    ["2024", 1],
  ]);
});

test("the week starts on Monday, also seen from a Sunday", () => {
  expect(groups(at(2026, 11, 27), at(2026, 11, 21), at(2026, 11, 20))).toEqual([
    ["This week", 1],
    ["December", 1],
  ]);
});

test("yesterday and this week still apply across a new year", () => {
  // Friday 1 January 2027.
  expect(groups(at(2027, 0, 1), at(2026, 11, 31), at(2026, 11, 28), at(2026, 11, 27))).toEqual([
    ["Yesterday", 1],
    ["This week", 1],
    ["2026", 1],
  ]);
});

test("a time slightly ahead of this clock counts as today, and no versions give no groups", () => {
  expect(groups(WEDNESDAY, at(2026, 11, 24, 1))).toEqual([["Today", 1]]);
  expect(groups(WEDNESDAY)).toEqual([]);
});
