import { Box } from "@mui/material";
import { theme, tokens } from "../../../styles/theme.ts";

/** The wordmark: a drawn "CV", its V running on like a tick, then "Editor". */
export function Logo({ size = 19 }: { size?: number }) {
  return (
    <Box
      component="span"
      role="img"
      aria-label="CV Editor"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.2em",
        fontSize: size,
        fontWeight: 800,
        letterSpacing: "-0.02em",
        lineHeight: 1.25,
        color: tokens.navy,
      }}
    >
      <svg
        width="1.42em"
        height="1.02em"
        viewBox="6 12 53 38"
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ marginTop: "-0.08em" }}
      >
        <path stroke="currentColor" d="M28.8 26.2A11 11 0 1 0 28.8 41.8" />
        <path stroke={theme.palette.primary.main} d="M35 24L42 44.5L54 16" />
      </svg>
      Editor
    </Box>
  );
}
