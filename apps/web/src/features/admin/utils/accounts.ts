import type { Account } from "../../../types/api.types.ts";

export type Filter = "all" | "active" | "invited" | "suspended";
export type Action = "resend-invitation" | "suspend" | "restore" | "reset-password" | "delete";

/** Whether the invitation is still unfinished: not accepted, lapsed, or part way through setup. */
export const isInvitation = ({ status }: Account) =>
  status === "invited" || status === "expired" || status === "setting-up";

export function inFilter(account: Account, filter: Filter) {
  if (filter === "all") return true;
  return filter === "invited" ? isInvitation(account) : account.status === filter;
}

/** What the admin can do with an account. Nothing with their own. */
export function actionsFor(account: Account): Action[] {
  if (account.role === "admin") return [];
  if (account.suspended)
    return account.setupPending ? ["restore", "delete"] : ["restore", "reset-password", "delete"];
  return isInvitation(account)
    ? ["resend-invitation", "suspend", "delete"]
    : ["suspend", "reset-password", "delete"];
}

const REFUSED: Record<string, string> = {
  "account exists":
    "That address already has an account. If it is still invited, use Resend on its row.",
  "has CVs": "They already have CVs, so the account cannot be replaced.",
  "not pending": "This invitation can no longer be resent.",
  suspended: "This invitation can no longer be resent.",
};

/** What to show when an admin request fails. `status` and `code` come from ApiError. */
export function problem(e: Error & { status?: number; code?: string }) {
  // Only an invitation can be refused as malformed: the browser lets "name@host" through.
  if (e.status === 400) return "Enter a valid email address.";
  if (e.status === 429) return "Too many emails. Try again in a few minutes.";
  // 502 carries what Supabase said.
  if (e.status === 502 && e.code) return e.code;
  return (e.status === 409 && REFUSED[e.code ?? ""]) || e.message;
}
