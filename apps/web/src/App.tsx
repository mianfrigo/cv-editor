import { CssBaseline, ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRoutes } from "./routes/AppRoutes.tsx";
import { clearOnUserChange } from "./services/api.ts";
import { theme } from "./styles/theme.ts";

const queryClient = new QueryClient();
// The next account on this tab must not see this one's data.
clearOnUserChange(queryClient);

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <AppRoutes />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
