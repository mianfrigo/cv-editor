import { Paper } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { ReactNode } from "react";

/** The application window, full-bleed. */
export function Window({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Paper
      square
      elevation={0}
      sx={[
        {
          overflow: "hidden",
          height: { xs: "auto", md: "100vh" },
          minHeight: { xs: "100vh", md: 0 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Paper>
  );
}
