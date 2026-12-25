import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { ProtectedRoute } from "./ProtectedRoute.tsx";

// Each screen is its own download: the login page does not pull in the editor.
const router = createBrowserRouter([
  {
    path: "/login",
    lazy: async () => ({ Component: (await import("../pages/Login/Login.tsx")).Login }),
  },
  {
    path: "/reset-password",
    lazy: async () => ({
      Component: (await import("../pages/ResetPassword/ResetPassword.tsx")).ResetPassword,
    }),
  },
  {
    path: "/accept-invite",
    lazy: async () => ({
      Component: (await import("../pages/AcceptInvite/AcceptInvite.tsx")).AcceptInvite,
    }),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/",
        lazy: async () => ({
          Component: (await import("../pages/Dashboard/Dashboard.tsx")).Dashboard,
        }),
      },
      {
        path: "/settings",
        lazy: async () => ({
          Component: (await import("../pages/Settings/Settings.tsx")).Settings,
        }),
      },
      {
        path: "/admin",
        lazy: async () => ({ Component: (await import("../pages/Admin/Admin.tsx")).Admin }),
      },
      {
        path: "/cv/:id",
        lazy: async () => ({ Component: (await import("../pages/Editor/Editor.tsx")).Editor }),
      },
    ],
  },
]);

export function AppRoutes() {
  return <RouterProvider router={router} />;
}
