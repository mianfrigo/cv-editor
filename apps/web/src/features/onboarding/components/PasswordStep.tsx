import { Alert, Box, Button, Stack, TextField, Typography } from "@mui/material";
import { type FormEvent, useState } from "react";
import { supabase } from "../../../services/supabase.ts";
import { problem } from "../utils/invite.ts";

/** The first password, saved at once so a person who stops here can sign in and carry on. */
export function PasswordStep({ email, onDone }: { email: string; onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [tried, setTried] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const short = tried && password.length < 8;
  const differs = tried && repeat !== password;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (password.length < 8 || repeat !== password) return;
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.updateUser({ password, data: { password_set: true } });
    setBusy(false);
    // "Same password": it was saved on an earlier try whose answer never arrived.
    if (error && error.code !== "same_password") setError(problem(error));
    else onDone();
  }

  return (
    <Box component="form" noValidate onSubmit={submit}>
      <Typography variant="h1" component="h1">
        Choose a password
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 3.5 }}>
        You will sign in with it and {email}.
      </Typography>
      {/* Tells a password manager whose password this is. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <Stack spacing={2}>
        <TextField
          autoFocus
          type="password"
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={short}
          helperText={short ? "Use at least 8 characters." : "At least 8 characters"}
        />
        <TextField
          type="password"
          label="Repeat password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          error={differs}
          helperText={differs ? "The two passwords do not match." : undefined}
        />
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 3.5 }}>
        <Button type="submit" variant="contained" disabled={busy}>
          Continue
        </Button>
      </Box>
    </Box>
  );
}
