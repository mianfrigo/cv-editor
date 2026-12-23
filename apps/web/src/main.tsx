import "@fontsource-variable/manrope";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, Outlet } from "react-router";
import { RouterProvider } from "react-router/dom";
import { useSession } from "./supabase.ts";
import { theme } from "./theme.ts";
import { Loading } from "./ui.tsx";

function RequireSession() {
  const session = useSession();
  if (session === undefined) return <Loading />;
  return session ? <Outlet /> : <Navigate to="/login" replace />;
}

// Each screen is its own download: the login page does not pull in the editor.
const router = createBrowserRouter([
  { path: "/login", lazy: async () => ({ Component: (await import("./Login.tsx")).Login }) },
  {
    element: <RequireSession />,
    children: [
      { path: "/", lazy: async () => ({ Component: (await import("./Dashboard.tsx")).Dashboard }) },
      {
        path: "/cv/:id",
        lazy: async () => ({ Component: (await import("./editor/Editor.tsx")).Editor }),
      },
    ],
  },
]);

const queryClient = new QueryClient();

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
