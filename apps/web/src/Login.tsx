import { renderCv } from "@cv/render";
import { starterDoc } from "@cv/schema";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { supabase } from "./supabase.ts";
import { tokens } from "./theme.ts";
import { PageFrame, Window } from "./ui.tsx";

export function Login() {
  // Signing in lands on the dashboard: fetch it while the form is being filled in.
  useEffect(() => {
    void import("./Dashboard.tsx");
  }, []);
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState("");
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
      if (error) setError(error.message);
      else navigate("/");
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: String(f.get("name")) } },
      });
      if (error) setError(error.message);
      // No session yet means the project wants the email confirmed first.
      else if (!data.session) setNotice("Check your email to confirm your account, then sign in.");
      else navigate("/");
    }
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
            <PageFrame html={hero} title="Sample CV" thumb />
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
          {mode === "up" && <TextField name="name" label="Name" required autoComplete="name" />}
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
