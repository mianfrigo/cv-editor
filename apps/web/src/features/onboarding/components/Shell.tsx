import type { ProfileSetup } from "@cv/schema";
import { Box, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { ReactNode } from "react";
import { Window } from "../../../components/layout/Window/Window.tsx";
import { tokens } from "../../../styles/theme.ts";
import { previewDoc } from "../utils/preview.ts";
import { LivePage, type View } from "./LivePage.tsx";

const STILL = "@media (prefers-reduced-motion: reduce)";

/** The work on the left, the person's page on the right. A narrow screen shows the work alone. */
export function Shell({
  steps,
  current = 0,
  view,
  details = {},
  email = "",
  children,
}: {
  steps?: string[];
  /** Index of the step being filled in. */
  current?: number;
  view: View;
  details?: Partial<ProfileSetup>;
  email?: string;
  children: ReactNode;
}) {
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"), { noSsr: true });

  return (
    <Window
      sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(440px, 42%) 1fr" } }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          overflow: "auto",
          px: { xs: 2.5, md: 6 },
          py: { xs: 2.5, md: 3.5 },
        }}
      >
        <Typography sx={{ fontWeight: 800, fontSize: 17, color: tokens.navy }}>
          CV Editor
        </Typography>
        <Box sx={{ my: "auto", py: 4, width: 1, maxWidth: 420, alignSelf: "center" }}>
          {steps && (
            <Box
              component="ol"
              aria-label="Setup progress"
              sx={{ listStyle: "none", display: "flex", gap: 1, m: 0, mb: 4, p: 0 }}
            >
              {steps.map((label, i) => (
                <Box
                  component="li"
                  key={label}
                  aria-current={i === current ? "step" : undefined}
                  sx={{
                    flex: 1,
                    position: "relative",
                    pt: 1.5,
                    fontSize: 12,
                    fontWeight: 700,
                    color: i <= current ? "text.primary" : "text.secondary",
                    "&::before, &::after": {
                      content: '""',
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 4,
                      borderRadius: 2,
                      bgcolor: "#e3e9f3",
                    },
                    "&::after": {
                      bgcolor: "primary.main",
                      scale: i <= current ? "1 1" : "0 1",
                      transformOrigin: "left",
                      transition: "scale .7s cubic-bezier(.16,1,.3,1)",
                      [STILL]: { transition: "none" },
                    },
                  }}
                >
                  {label}
                </Box>
              ))}
            </Box>
          )}
          <Box
            key={current}
            sx={{
              animation: "onboarding-rise .5s cubic-bezier(.16,1,.3,1) both",
              "@keyframes onboarding-rise": { from: { opacity: 0, translate: "0 14px" } },
              [STILL]: { animation: "none" },
            }}
          >
            {children}
          </Box>
        </Box>
      </Box>
      {wide && <LivePage doc={previewDoc(details, email)} view={view} />}
    </Window>
  );
}
