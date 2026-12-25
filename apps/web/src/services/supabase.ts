import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env.ts";
import { acceptsUrlSession } from "./sessionUrl.ts";

export const supabase = createClient(env.supabaseUrl, env.supabaseKey, {
  auth: { detectSessionInUrl: acceptsUrlSession },
});

/** True once a password reset link has signed this page in. */
export let recovering = false;
// Subscribed as the client is made, so the event cannot be missed.
supabase.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") recovering = true;
});

/** `Authorization` header for the API. getSession refreshes an expired token first. */
export async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}
