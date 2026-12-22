import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUp from "@mui/icons-material/KeyboardArrowUp";
import { Box, IconButton } from "@mui/material";
import type { ReactNode } from "react";

/** Moves the item at `from` to position `to`, in place. */
export function moveItem<T>(list: T[], from: number, to: number) {
  const [item] = list.splice(from, 1);
  if (item !== undefined) list.splice(to, 0, item);
}

/** One row of a sortable list: up and down buttons, then the row itself. */
export function SortableRow(props: {
  index: number;
  count: number;
  label: string;
  onMove: (from: number, to: number) => void;
  top?: boolean;
  children: ReactNode;
}) {
  const arrow = { p: 0.25, color: "text.secondary" } as const;
  return (
    <Box sx={{ display: "flex", gap: 0.5, alignItems: props.top ? "flex-start" : "center" }}>
      <Box sx={{ display: "flex", flexDirection: "column", flex: "none" }}>
        <IconButton
          size="small"
          sx={arrow}
          disabled={props.index === 0}
          aria-label={`Move ${props.label} up`}
          onClick={() => props.onMove(props.index, props.index - 1)}
        >
          <KeyboardArrowUp fontSize="small" />
        </IconButton>
        <IconButton
          size="small"
          sx={arrow}
          disabled={props.index === props.count - 1}
          aria-label={`Move ${props.label} down`}
          onClick={() => props.onMove(props.index, props.index + 1)}
        >
          <KeyboardArrowDown fontSize="small" />
        </IconButton>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>{props.children}</Box>
    </Box>
  );
}
