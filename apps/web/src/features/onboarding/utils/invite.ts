/** The invitation token in the address. It sits after "#", so no server ever receives it. */
export function inviteToken(hash: string): string | null {
  const params = new URLSearchParams(hash.slice(1));
  return params.get("type") === "invite" ? params.get("token_hash") || null : null;
}

export type Screen =
  "loading" | "accept" | "other-account" | "setup" | "expired" | "home" | "login";

export function inviteScreen(s: {
  token: boolean;
  /** Undefined while it loads. */
  session: boolean | undefined;
  setupPending: boolean | undefined;
  expired: boolean;
}): Screen {
  if (s.session === undefined) return "loading";
  if (s.session) {
    // A link is never used over a session that is already there, whoever's it is.
    if (s.token) return "other-account";
    if (s.setupPending === undefined) return "loading";
    return s.setupPending ? "setup" : "home";
  }
  if (s.expired) return "expired";
  return s.token ? "accept" : "login";
}

/** What to say when a call to Supabase fails: a browser's own network error means nothing to people. */
export const problem = (error: { status?: number; message: string }) =>
  !error.status || error.status >= 500
    ? "Could not connect. Check your connection and try again."
    : error.message;

/** Why the link could not be accepted: lapsed or used, or something worth saying and retrying. */
export function rejected(error: {
  code?: string;
  status?: number;
  message: string;
}): { expired: true } | { expired: false; message: string } {
  if (error.code === "user_banned")
    return { expired: false, message: "This account is suspended." };
  // Not reaching Supabase, or being told to wait, says nothing about the link.
  const retry = !error.status || error.status === 429 || error.status >= 500;
  return retry ? { expired: false, message: problem(error) } : { expired: true };
}

/** Setup resumes after the password once one has been chosen. */
export const startStep = (metadata: Record<string, unknown> | undefined): 1 | 2 =>
  metadata?.password_set ? 2 : 1;
