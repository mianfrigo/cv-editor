import MailIcon from "@mui/icons-material/Mail";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { Loading } from "../../components/common/Loading/Loading.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { Setup } from "../../features/onboarding/components/Setup.tsx";
import { Shell } from "../../features/onboarding/components/Shell.tsx";
import { inviteScreen, inviteToken, rejected } from "../../features/onboarding/utils/invite.ts";
import { useMe } from "../../hooks/useMe.ts";
import { useSession } from "../../hooks/useSession.ts";
import { signOutHere } from "../../services/api.ts";
import { supabase } from "../../services/supabase.ts";
import { dotted, tokens } from "../../styles/theme.ts";

const PITCH = {
  title: "Your CV, exactly as it prints.",
  subtitle: "Write on one side, see the A4 page on the other.",
};

const mark = {
  width: 48,
  height: 48,
  borderRadius: "14px",
  display: "grid",
  placeItems: "center",
};

/**
 * Where the invitation email's link lands, and where setup is finished. Opening it does nothing:
 * the link is used when the button is pressed, so a mail scanner does not use it up.
 */
export function AcceptInvite() {
  const navigate = useNavigate();
  const token = inviteToken(useLocation().hash);
  const session = useSession();
  const [accepting, setAccepting] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [error, setError] = useState("");
  const me = useMe(Boolean(session) && !token && !accepting);

  async function accept(token_hash: string) {
    setAccepting(true);
    setError("");
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: "invite" });
    if (error) {
      const why = rejected(error);
      if (why.expired) setRefused(token_hash);
      else setError(why.message);
    } else await navigate("/accept-invite", { replace: true });
    setAccepting(false);
  }

  // The session appears before verifyOtp returns: stay on the button until it has.
  const screen = accepting
    ? "accept"
    : inviteScreen({
        token: Boolean(token),
        session: session === undefined ? undefined : Boolean(session),
        setupPending: me.data?.setupPending,
        expired: refused !== null && refused === token,
      });

  if (screen === "home") return <Navigate to="/" replace />;
  if (screen === "login") return <Navigate to="/login" replace />;
  if (screen === "setup" && session && me.data) return <Setup user={session.user} me={me.data} />;

  if (screen === "accept" && token)
    return (
      <Shell {...PITCH}>
        <Stack spacing={2}>
          <Box sx={{ ...mark, bgcolor: tokens.tint, color: "primary.dark" }}>
            <MailIcon />
          </Box>
          <Typography variant="h1" component="h1">
            You’re invited
          </Typography>
          <Typography color="text.secondary">
            Accept to set up your account. Three short steps.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <Button
            variant="contained"
            size="large"
            disabled={accepting}
            onClick={() => accept(token)}
          >
            Accept invitation
          </Button>
          <Typography variant="body2" color="text.secondary">
            Invitation links work once and last 24 hours.
          </Typography>
        </Stack>
      </Shell>
    );

  if (screen === "other-account")
    return (
      <Shell {...PITCH}>
        <Stack spacing={2}>
          <Typography variant="h1" component="h1">
            You’re already signed in
          </Typography>
          <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            You’re signed in as {session?.user.email}. Already accepted this invitation? Continue to
            the app. To use this link for another account, sign out first.
          </Typography>
          <Button component={Link} to="/" variant="contained" size="large">
            Continue to the app
          </Button>
          <Button variant="outlined" size="large" onClick={signOutHere}>
            Sign out
          </Button>
        </Stack>
      </Shell>
    );

  if (screen === "expired")
    return (
      <Window sx={[{ display: "grid", placeItems: "center", p: 3 }, dotted]}>
        <Stack spacing={2} sx={{ width: "100%", maxWidth: 400 }}>
          <Box sx={{ ...mark, bgcolor: "#fdf1d8", color: "#8a5300" }}>
            <ScheduleIcon />
          </Box>
          <Typography variant="h1" component="h1">
            This invitation has expired
          </Typography>
          <Typography color="text.secondary">
            Invitation links work once and last 24 hours. Ask the person who runs this CV Editor to
            send you a new one.
          </Typography>
          <Typography color="text.secondary">
            Already chose a password? Sign in, or use “Forgot password?” there.
          </Typography>
          <Button component={Link} to="/login" variant="outlined" size="large">
            Go to sign in
          </Button>
        </Stack>
      </Window>
    );

  if (me.isError)
    return (
      <Window sx={[{ display: "grid", placeItems: "center", p: 3 }, dotted]}>
        <Stack spacing={2} sx={{ width: "100%", maxWidth: 400 }}>
          <Alert severity="error">Your account could not be loaded.</Alert>
          <Button variant="contained" onClick={() => me.refetch()}>
            Try again
          </Button>
          <Button onClick={signOutHere}>Sign out</Button>
        </Stack>
      </Window>
    );

  return <Loading />;
}
