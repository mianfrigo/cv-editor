import "@fontsource-variable/manrope";
import { CssBaseline, LinearProgress, ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, Outlet, useNavigation } from "react-router";
import { RouterProvider } from "react-router/dom";
import { clearOnUserChange } from "./api.ts";
import { useSession } from "./supabase.ts";
import { theme } from "./theme.ts";
import { Loading } from "./ui.tsx";

function RequireSession() {
  const session = useSession();
  const navigating = useNavigation().state !== "idle";
  if (session === undefined) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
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

// Each screen is its own download: the login page does not pull in the editor.
const router = createBrowserRouter([
  { path: "/login", lazy: async () => ({ Component: (await import("./Login.tsx")).Login }) },
  {
    path: "/reset-password",
    lazy: async () => ({ Component: (await import("./ResetPassword.tsx")).ResetPassword }),
  },
  {
    element: <RequireSession />,
    children: [
      { path: "/", lazy: async () => ({ Component: (await import("./Dashboard.tsx")).Dashboard }) },
      {
        path: "/settings",
        lazy: async () => ({ Component: (await import("./Settings.tsx")).Settings }),
      },
      { path: "/admin", lazy: async () => ({ Component: (await import("./Admin.tsx")).Admin }) },
      {
        path: "/cv/:id",
        lazy: async () => ({ Component: (await import("./editor/Editor.tsx")).Editor }),
      },
    ],
  },
]);

const queryClient = new QueryClient();
// The next account on this tab must not see this one's data.
clearOnUserChange(queryClient);

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
