// The only place that talks to Supabase's admin API, and the only reader of the service role key.
import { type AuthError, createClient } from "@supabase/supabase-js";

export class AccountsError extends Error {}

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new AccountsError(`${name} is not set on the server`);
  return value;
};

const client = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Where an emailed link comes back to. */
const appUrl = (path: string) => `${env("APP_URL").replace(/\/+$/, "")}${path}`;

async function check(result: Promise<{ error: AuthError | null }>) {
  const { error } = await result;
  if (!error) return;
  // Only Supabase's own answers are passed on to the browser. A request that never got through
  // reports the fetch error, which can quote the key; it has no HTTP status.
  throw new AccountsError(
    error.status ? error.message : "Could not reach Supabase; check the server's settings",
  );
}

/** A mutable object so the tests can replace these with recorders. */
export const accounts = {
  /**
   * Emails an invitation, again if one is still unaccepted. The account's id, or null if the
   * address already has an account that has been confirmed.
   */
  async invite(email: string): Promise<string | null> {
    const redirectTo = appUrl("/accept-invite");
    const result = await client().auth.admin.inviteUserByEmail(email, { redirectTo });
    if (result.error?.code === "email_exists") return null;
    await check(Promise.resolve(result));
    return result.data.user?.id ?? null;
  },
  /** Stops (or allows again) sign-in and token refresh. Tokens already issued stay valid. */
  async ban(id: string, on: boolean) {
    await check(client().auth.admin.updateUserById(id, { ban_duration: on ? "876000h" : "none" }));
  },
  async remove(id: string) {
    await check(client().auth.admin.deleteUser(id));
  },
  async sendReset(email: string) {
    const redirectTo = appUrl("/reset-password");
    await check(client().auth.resetPasswordForEmail(email, { redirectTo }));
  },
};
