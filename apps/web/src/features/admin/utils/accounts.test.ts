import { describe, expect, test } from "vitest";
import type { Account } from "../../../types/api.types.ts";
import { actionsFor, inFilter, problem } from "./accounts.ts";

const account = (over: Partial<Account> = {}): Account => ({
  id: "1",
  email: "a@example.com",
  firstName: "",
  lastName: "",
  role: "user",
  suspended: over.status === "suspended",
  joinedAt: null,
  cvCount: 0,
  status: "active",
  invitedAt: null,
  setupPending: false,
  ...over,
});
const STATUSES = ["invited", "expired", "setting-up", "active", "suspended"] as const;

describe("filter", () => {
  const holds = (filter: Parameters<typeof inFilter>[1]) =>
    STATUSES.filter((status) => inFilter(account({ status }), filter));

  test("Invited holds every invitation that is not finished", () => {
    expect(holds("invited")).toEqual(["invited", "expired", "setting-up"]);
  });

  test("the others hold their own", () => {
    expect(holds("active")).toEqual(["active"]);
    expect(holds("suspended")).toEqual(["suspended"]);
    expect(holds("all")).toEqual([...STATUSES]);
  });
});

test("an unfinished invitation can be resent, not reset", () => {
  for (const status of ["invited", "expired", "setting-up"] as const) {
    expect(actionsFor(account({ status, setupPending: true }))).toEqual([
      "resend-invitation",
      "suspend",
      "delete",
    ]);
  }
});

test("actions for accounts that are set up, suspended or the admin", () => {
  expect(actionsFor(account())).toEqual(["suspend", "reset-password", "delete"]);
  expect(actionsFor(account({ status: "suspended", setupPending: true }))).toEqual([
    "restore",
    "delete",
  ]);
  expect(actionsFor(account({ status: "suspended" }))).toEqual([
    "restore",
    "reset-password",
    "delete",
  ]);
  expect(actionsFor(account({ role: "admin" }))).toEqual([]);
});

test("a refused address reads as such, not as a request", () => {
  const error = Object.assign(new Error("POST /api/admin/invitations: 400"), { status: 400 });
  expect(problem(error)).toBe("Enter a valid email address.");
});
