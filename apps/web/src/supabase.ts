import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { acceptsUrlSession } from "./sessionUrl.ts";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env");
}

export const supabase = createClient(url, key, {
  auth: { detectSessionInUrl: acceptsUrlSession },
});

/** True once a password reset link has signed this page in. */
export let recovering = false;
// Subscribed as the client is made, so the event cannot be missed.
supabase.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") recovering = true;
});

/** The signed-in session: undefined while it loads, null when signed out. */
export function useSession() {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

/** `Authorization` header for the API. getSession refreshes an expired token first. */
export async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}
