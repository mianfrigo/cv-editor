import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { Button, IconButton, Paper, Tooltip } from "@mui/material";

export const ZOOM_MIN = 0.3;
export const ZOOM_MAX = 2;

/** The next zoom stop above or below `now`: whole multiples of 10%, within the limits. */
export function stepZoom(now: number, dir: 1 | -1): number {
  const tenths = now * 10;
  const next = dir > 0 ? Math.floor(tenths + 1e-6) + 1 : Math.ceil(tenths - 1e-6) - 1;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(next) / 10));
}

/** Floating zoom control, centred at the bottom of its (relatively positioned) parent. */
export function ZoomBar(props: {
  value: number;
  fitted: boolean;
  onStep: (dir: 1 | -1) => void;
  onFit: () => void;
}) {
  const pct = Math.round(props.value * 100);
  return (
    <Paper
      role="group"
      aria-label="Zoom"
      elevation={0}
      sx={{
        position: "absolute",
        bottom: 20,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 2,
        display: "flex",
        alignItems: "center",
        gap: 0.25,
        p: 0.5,
        borderRadius: 99,
        border: 1,
        borderColor: "divider",
        boxShadow: "0 8px 24px -8px rgba(20,40,90,.35)",
      }}
    >
      <IconButton
        size="small"
        aria-label="Zoom out"
        disabled={props.value <= ZOOM_MIN + 1e-6}
        onClick={() => props.onStep(-1)}
      >
        <RemoveIcon fontSize="small" />
      </IconButton>
      <Tooltip title={props.fitted ? "Fits the width" : "Fit to width"}>
        <Button
          size="small"
          color="inherit"
          aria-label={`Zoom ${pct}%. Fit to width`}
          onClick={props.onFit}
          sx={{ minWidth: 58, fontWeight: 800, borderRadius: 99, px: 1 }}
        >
          {pct}%
        </Button>
      </Tooltip>
      <IconButton
        size="small"
        aria-label="Zoom in"
        disabled={props.value >= ZOOM_MAX - 1e-6}
        onClick={() => props.onStep(1)}
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Paper>
  );
}
