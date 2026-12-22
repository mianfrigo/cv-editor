import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, Outlet } from "react-router";
import { RouterProvider } from "react-router/dom";
import { authClient } from "./api.ts";
import { Dashboard } from "./Dashboard.tsx";
import { Editor } from "./editor/Editor.tsx";
import { Login } from "./Login.tsx";
import "./styles.css";

function RequireSession() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <p className="center">Loading…</p>;
  return data ? <Outlet /> : <Navigate to="/login" replace />;
}

const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    element: <RequireSession />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/cv/:id", element: <Editor /> },
    ],
  },
]);

const queryClient = new QueryClient();

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
