import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loading } from "../../components/common/Loading/Loading.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { useSession } from "../../hooks/useSession.ts";
import { recovering, supabase } from "../../services/supabase.ts";
import { dotted } from "../../styles/theme.ts";

/** Where the reset email's link lands. The link signs the user in; this sets the new password. */
export function ResetPassword() {
  const navigate = useNavigate();
  const session = useSession();
  // Supabase reports an expired or used link in the hash.
  const [linkError] = useState(() => location.hash.includes("error"));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== f.get("repeat")) return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    // password_set: an invited person who resets instead is not asked to choose one again.
    const { error } = await supabase.auth.updateUser({ password, data: { password_set: true } });
    setBusy(false);
    if (error) setError(error.message);
    else navigate("/");
  }

  if (session === undefined) return <Loading />;
  // Signed in some other way: whoever is at the browser has not shown they may set a password.
  if (session && !linkError && !recovering) {
    return (
      <Window sx={[{ display: "grid", placeItems: "center", p: 3 }, dotted]}>
        <Stack spacing={2} sx={{ width: "100%", maxWidth: 340 }}>
          <Typography variant="h1" component="h1">
            Change your password
          </Typography>
          <Typography color="text.secondary">
            This page sets a password straight from a reset email. You are signed in, so change it
            in Account settings.
          </Typography>
          <Button component={Link} to="/settings" variant="contained" size="large">
            Account settings
          </Button>
        </Stack>
      </Window>
    );
  }
  const valid = session && !linkError;
  return (
    <Window sx={[{ display: "grid", placeItems: "center", p: 3 }, dotted]}>
      <Stack component="form" onSubmit={submit} spacing={2} sx={{ width: "100%", maxWidth: 340 }}>
        <Typography variant="h1" component="h1">
          {valid ? "New password" : "Link no longer valid"}
        </Typography>
        {valid ? (
          <>
            {/* Whose password this is: a link someone else sent signs in as them. */}
            <Typography color="text.secondary">For {session.user.email}</Typography>
            {["password", "repeat"].map((name) => (
              <TextField
                key={name}
                name={name}
                label={name === "password" ? "New password" : "Repeat new password"}
                type="password"
                required
                autoComplete="new-password"
                slotProps={{ htmlInput: { minLength: 8 } }}
                helperText={name === "password" ? "At least 8 characters" : undefined}
              />
            ))}
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="submit" variant="contained" size="large" disabled={busy}>
              Save password
            </Button>
          </>
        ) : (
          <>
            <Typography color="text.secondary">
              The reset link has expired or was already used. Ask for a new one from the sign-in
              screen with "Forgot password?".
            </Typography>
            <Button component={Link} to="/login" variant="contained" size="large">
              Go to sign in
            </Button>
          </>
        )}
      </Stack>
    </Window>
  );
}
