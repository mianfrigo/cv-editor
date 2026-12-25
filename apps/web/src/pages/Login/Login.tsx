import { renderCv } from "@cv/render";
import { starterDoc } from "@cv/schema";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { PageFrame } from "../../components/common/PageFrame/PageFrame.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { supabase } from "../../services/supabase.ts";
import { tokens } from "../../styles/theme.ts";

const SUSPENDED = "This account is suspended.";

export function Login() {
  // Signing in lands on the dashboard: fetch it while the form is being filled in.
  useEffect(() => {
    void import("../Dashboard/Dashboard.tsx");
  }, []);
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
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
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.code === "user_banned" ? SUSPENDED : error.message);
      else navigate("/");
    } else {
      const first = String(f.get("firstName")).trim();
      const last = String(f.get("lastName")).trim();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        // The API reads the two names; the account menu falls back to `name`.
        options: {
          data: { name: `${first} ${last}`.trim(), first_name: first, last_name: last },
          // The confirmation link comes back to the address they signed up on, if Supabase lists it.
          emailRedirectTo: location.origin,
        },
      });
      if (error) setError(error.message);
      // No session yet means the project wants the email confirmed first.
      else if (!data.session) setNotice("Check your email to confirm your account, then sign in.");
      else navigate("/");
    }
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
            {mode === "in" ? "Sign in" : "Create account"}
          </Typography>
          {mode === "up" && (
            <Stack direction="row" spacing={1.5}>
              <TextField name="firstName" label="First name" required autoComplete="given-name" />
              <TextField name="lastName" label="Last name" required autoComplete="family-name" />
            </Stack>
          )}
          <TextField name="email" label="Email" type="email" required autoComplete="email" />
          <TextField
            name="password"
            label="Password"
            type="password"
            required
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            slotProps={{ htmlInput: { minLength: 8 } }}
            helperText={mode === "up" ? "At least 8 characters" : undefined}
          />
          {mode === "in" && (
            <Button
              size="small"
              sx={{ alignSelf: "flex-end", mt: "4px !important" }}
              disabled={busy}
              onClick={(e) => forgot(e.currentTarget.form)}
            >
              Forgot password?
            </Button>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}
          <Button type="submit" variant="contained" size="large" disabled={busy}>
            {mode === "in" ? "Sign in" : "Sign up"}
          </Button>
          <Button
            onClick={() => {
              setError("");
              setNotice("");
              setMode(mode === "in" ? "up" : "in");
            }}
          >
            {mode === "in" ? "No account? Sign up" : "Have an account? Sign in"}
          </Button>
        </Stack>
      </Box>
    </Window>
  );
}
