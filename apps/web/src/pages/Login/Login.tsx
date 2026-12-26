import { renderCv } from "@cv/render";
import { starterDoc } from "@cv/schema";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { Loading } from "../../components/common/Loading/Loading.tsx";
import { PageFrame } from "../../components/common/PageFrame/PageFrame.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { useSession } from "../../hooks/useSession.ts";
import { supabase } from "../../services/supabase.ts";
import { tokens } from "../../styles/theme.ts";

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
  const hero = useMemo(() => renderCv(starterDoc(), "Your CV"), []);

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
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "flex-end",
          position: "relative",
          overflow: "hidden",
          bgcolor: tokens.navy,
          color: "#fff",
          p: 7,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            position: "absolute",
            top: 56,
            right: 56,
            width: 300,
            transform: "rotate(-4deg)",
            boxShadow: "0 30px 60px -20px rgba(0,0,0,.6)",
            overflow: "hidden",
          }}
        >
          <Box sx={{ height: 430, overflow: "hidden" }}>
            <PageFrame html={hero} title="Sample CV" />
          </Box>
        </Paper>
        <Typography
          variant="h1"
          sx={{ fontSize: 38, lineHeight: 1.12, maxWidth: 420, position: "relative" }}
        >
          Your CV, exactly as it prints.
        </Typography>
        <Typography sx={{ color: "#bcd0f3", mt: 1.5, maxWidth: 380, position: "relative" }}>
          Write on one side, see the A4 page on the other. Every change is saved and can be
          restored.
        </Typography>
      </Box>

      <Box sx={{ display: "grid", placeItems: "center", p: 3 }}>
        <Stack component="form" onSubmit={submit} spacing={2} sx={{ width: "100%", maxWidth: 340 }}>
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
