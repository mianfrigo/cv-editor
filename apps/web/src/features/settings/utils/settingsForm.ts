import type { ProfilePatch } from "@cv/schema";
import type { Me } from "../../../types/api.types.ts";

/** What the settings form holds. */
export type Fields = Omit<Me, "role" | "setupPending">;

/**
 * What to save: only what was edited since the form was filled or last saved, so a form left open
 * cannot undo what was changed elsewhere. `email` is set when a new address was typed.
 */
export function edited(form: Fields, saved: Fields) {
  const { email, ...rest } = form;
  const details: ProfilePatch = Object.fromEntries(
    Object.entries(rest).filter(([name, value]) => value !== saved[name as keyof Fields]),
  );
  const address = email.trim();
  const same = address.toLowerCase() === saved.email.toLowerCase();
  return { details, email: same ? undefined : address };
}
