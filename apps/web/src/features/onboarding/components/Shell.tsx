import CheckIcon from "@mui/icons-material/Check";
import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { Window } from "../../../components/layout/Window/Window.tsx";
import { dotted, tokens } from "../../../styles/theme.ts";

export type Step = { label: string; note?: string };

/** Navy panel beside the work. On a narrow screen it shrinks to a bar with the progress. */
export function Shell({
  title,
  subtitle,
  steps,
  current = 0,
  children,
}: {
  title: string;
  subtitle: string;
  steps?: Step[];
  /** Index of the step being filled in. */
  current?: number;
  children: ReactNode;
}) {
  return (
    <Window
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "420px 1fr" },
        gridTemplateRows: { xs: "auto 1fr", md: "1fr" },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          overflow: "auto",
          bgcolor: tokens.navy,
          color: "#fff",
          px: { xs: 2.5, md: 6 },
          py: { xs: 2, md: 7 },
        }}
      >
        <Typography sx={{ fontWeight: 800, fontSize: 17 }}>CV Editor</Typography>
        <Box sx={{ display: { xs: "none", md: "block" }, mt: "auto" }}>
          <Typography variant="h1" component="p" sx={{ fontSize: 32, lineHeight: 1.2 }}>
            {title}
          </Typography>
          <Typography sx={{ color: "#bcd0f3", mt: 1.25, overflowWrap: "anywhere" }}>
            {subtitle}
          </Typography>
          {steps && (
            <Box component="ol" sx={{ listStyle: "none", m: 0, mt: 4, p: 0 }}>
              {steps.map((step, i) => (
                <Box
                  component="li"
                  key={step.label}
                  aria-current={i === current ? "step" : undefined}
                  sx={{ display: "flex", gap: 1.75, pb: 2.75 }}
                >
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      flex: "none",
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      fontSize: 12,
                      fontWeight: 700,
                      border: "1px solid rgba(255,255,255,.35)",
                      ...(i < current && { bgcolor: "primary.dark", borderColor: "primary.dark" }),
                      ...(i === current && {
                        bgcolor: "#fff",
                        borderColor: "#fff",
                        color: tokens.navy,
                      }),
                    }}
                  >
                    {i < current ? <CheckIcon sx={{ fontSize: 16 }} /> : i + 1}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, lineHeight: "28px" }}>
                      {step.label}
                    </Typography>
                    {step.note && (
                      <Typography sx={{ fontSize: 12, color: "#bcd0f3", overflowWrap: "anywhere" }}>
                        {step.note}
                      </Typography>
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </Box>
        {steps && (
          <Box
            role="progressbar"
            aria-label="Setup progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={current + 1}
            sx={{ display: { xs: "flex", md: "none" }, gap: 0.75, mt: 1.5 }}
          >
            {steps.map((step, i) => (
              <Box
                key={step.label}
                sx={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  bgcolor: i <= current ? "#fff" : "rgba(255,255,255,.25)",
                }}
              />
            ))}
          </Box>
        )}
      </Box>
      <Box sx={[{ overflow: "auto", display: "grid", placeItems: "center", p: 3 }, dotted]}>
        <Box sx={{ width: "100%", maxWidth: 420 }}>{children}</Box>
      </Box>
    </Window>
  );
}
