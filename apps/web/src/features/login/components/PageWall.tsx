import { renderCv } from "@cv/render";
import { sampleDoc } from "@cv/schema";
import Pause from "@mui/icons-material/Pause";
import PlayArrow from "@mui/icons-material/PlayArrow";
import { Box, IconButton, Typography } from "@mui/material";
import { useMemo, useState } from "react";
import { PageFrame } from "../../../components/common/PageFrame/PageFrame.tsx";
import { tokens } from "../../../styles/theme.ts";

// One list per column of the wall.
const COLUMNS = [
  ["classic", "nightfall", "thread"],
  ["banner", "split", "heather"],
  ["meridian", "tide", "executive"],
];
const SECONDS = [70, 90, 80];
const GAP = "22px";
const STILL = "@media (prefers-reduced-motion: reduce)";

/** The sign-in screen's brand panel: a sample CV in several templates, drifting behind the headline. */
export function PageWall() {
  const [paused, setPaused] = useState(false);
  const columns = useMemo(
    () =>
      COLUMNS.map((templates) =>
        templates.map((template) => ({
          template,
          html: renderCv({ ...sampleDoc(), template }, "Sample CV"),
        })),
      ),
    [],
  );

  return (
    <Box
      sx={{
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        bgcolor: tokens.navy,
        color: "#fff",
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          zIndex: -2,
          top: "-22%",
          bottom: "-22%",
          left: "50%",
          // Grows with the window's height too, so a column is never shorter than the panel.
          width: "max(136%, 90vh)",
          translate: "-50% 0",
          rotate: "-8deg",
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: GAP,
          "@keyframes cv-drift": { to: { translate: "0 -50%" } },
        }}
      >
        {columns.map((pages, i) => (
          <div key={COLUMNS[i]?.[0]}>
            <Box
              data-run
              sx={{
                display: "grid",
                gap: GAP,
                pb: GAP,
                animation: `cv-drift ${SECONDS[i]}s linear infinite`,
                animationDirection: i === 1 ? "reverse" : "normal",
                animationPlayState: paused ? "paused" : "running",
                [STILL]: { animation: "none" },
              }}
            >
              {/* Twice over, so that half the travel lands on an identical picture. */}
              {[0, 1].flatMap((copy) =>
                pages.map((p) => (
                  <Box
                    key={`${p.template}-${copy}`}
                    sx={{
                      borderRadius: "6px",
                      overflow: "hidden",
                      boxShadow: "0 24px 40px -18px rgba(2,10,36,.75)",
                    }}
                  >
                    <PageFrame html={p.html} title="Sample CV" />
                  </Box>
                )),
              )}
            </Box>
          </div>
        ))}
      </Box>

      <Box
        sx={{
          position: "absolute",
          inset: 0,
          zIndex: -1,
          background:
            "linear-gradient(to top, #08256a 0%, #08256a 20%, #08256ae6 30%, #08256a00 50%)",
        }}
      />

      <Box sx={{ position: "absolute", left: 0, bottom: 0, p: { md: 5, lg: 7 } }}>
        <Typography
          variant="h1"
          sx={{
            fontSize: "clamp(34px, 3.4vw, 54px)",
            lineHeight: 1.1,
            maxWidth: "11em",
            textWrap: "balance",
          }}
        >
          Your CV, exactly as it prints.
        </Typography>
        <Typography sx={{ color: "#bcd0f3", mt: 1.5, maxWidth: 380 }}>
          Write on one side, see the A4 page on the other. Every change is saved and can be
          restored.
        </Typography>
      </Box>

      <IconButton
        aria-label={paused ? "Play animation" : "Pause animation"}
        onClick={() => setPaused(!paused)}
        sx={{
          position: "absolute",
          right: 16,
          bottom: 16,
          color: "#bcd0f3",
          "&:hover": { color: "#fff", bgcolor: "rgba(255,255,255,.12)" },
          "&.Mui-focusVisible": { outline: "2px solid #fff" },
          [STILL]: { display: "none" },
        }}
      >
        {paused ? <PlayArrow /> : <Pause />}
      </IconButton>
    </Box>
  );
}
