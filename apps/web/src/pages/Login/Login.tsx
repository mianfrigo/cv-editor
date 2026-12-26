import { Alert, Box, Button, Stack, TextField, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { type FormEvent, useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { Loading } from "../../components/common/Loading/Loading.tsx";
import { Logo } from "../../components/common/Logo/Logo.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { PageWall } from "../../features/login/components/PageWall.tsx";
import { useSession } from "../../hooks/useSession.ts";
import { supabase } from "../../services/supabase.ts";

const SUSPENDED = "This account is suspended.";

export function Login() {
  // Signing in lands on the dashboard: fetch it while the form is being filled in.
  useEffect(() => {
    void import("../Dashboard/Dashboard.tsx");
  }, []);
  const session = useSession();
  const [params] = useSearchParams();
  const [error, setError] = useState(params.has("suspended") ? SUSPENDED : "");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  // Not built at all on a phone, rather than hidden: it is a few dozen frames.
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"), { noSsr: true });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    setError("");
    setNotice("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.code === "user_banned" ? SUSPENDED : error.message);
    setBusy(false);
  }

  async function forgot(form: HTMLFormElement | null) {
    const input = form?.elements.namedItem("email") as HTMLInputElement | null | undefined;
    if (!input) return;
    setError("");
    setNotice("");
    if (!input.value) input.required = true;
    if (!input.reportValidity()) return;
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(input.value, {
      redirectTo: `${location.origin}/reset-password`,
    });
    // Say the same for every address. Only "too many" and "could not reach" are worth telling apart.
    if (error && (error.status === 429 || !error.status)) setError(error.message);
    else setNotice("If that address has an account, a reset email is on its way.");
    setBusy(false);
  }

  // Signed in, whether already or just now: there is nothing to do here.
  if (session === undefined) return <Loading />;
  if (session) return <Navigate to="/" replace />;

  return (
    <Window sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
      {wide && <PageWall />}

      <Box sx={{ display: "grid", placeItems: "center", p: 3 }}>
        <Stack component="form" onSubmit={submit} spacing={2} sx={{ width: "100%", maxWidth: 340 }}>
          <Box sx={{ pb: 2 }}>
            <Logo size={24} />
          </Box>
          <Typography variant="h1" component="h1">
            Sign in
          </Typography>
          <TextField name="email" label="Email" type="email" required autoComplete="email" />
          <TextField
            name="password"
            label="Password"
            type="password"
            required
            autoComplete="current-password"
          />
          <Button
            size="small"
            sx={{ alignSelf: "flex-end", mt: "4px !important" }}
            disabled={busy}
            onClick={(e) => forgot(e.currentTarget.form)}
          >
            Forgot password?
          </Button>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}
          <Button type="submit" variant="contained" size="large" disabled={busy}>
            Sign in
          </Button>
        </Stack>
      </Box>
    </Window>
  );
}
