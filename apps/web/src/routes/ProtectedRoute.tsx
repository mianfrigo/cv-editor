import { LinearProgress } from "@mui/material";
import { Navigate, Outlet, useNavigation } from "react-router";
import { Loading } from "../components/common/Loading/Loading.tsx";
import { useMe } from "../hooks/useMe.ts";
import { useSession } from "../hooks/useSession.ts";

/** The screens under this need a signed-in account. */
export function ProtectedRoute() {
  const session = useSession();
  const navigating = useNavigation().state !== "idle";
  // Not waited for: only an invitee who has not finished setting up is sent elsewhere.
  const me = useMe(Boolean(session));
  if (session === undefined) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  if (me.data?.setupPending) return <Navigate to="/accept-invite" replace />;
  return (
    <>
      {/* A screen downloads on first visit; without this a click looks like it did nothing. */}
      {navigating && (
        <LinearProgress sx={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 2000 }} />
      )}
      {/* Another account signing in on this browser gets fresh screens, not the last one's forms. */}
      <Outlet key={session.user.id} />
    </>
  );
}
