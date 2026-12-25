import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton, Typography } from "@mui/material";
import type { ReactNode } from "react";

/** A side panel of the editor: a sticky title with a close button above the content. */
export function Panel(props: {
  label: string;
  title: ReactNode;
  hint?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Box
      component="aside"
      aria-label={props.label}
      sx={{
        overflow: "auto",
        borderLeft: { lg: 1 },
        borderTop: { xs: 1, lg: 0 },
        borderColor: "divider",
        pb: 3,
      }}
    >
      <Box
        sx={{
          px: 2.5,
          py: 2,
          position: "sticky",
          top: 0,
          zIndex: 2,
          bgcolor: "background.paper",
          borderBottom: 1,
          borderColor: "divider",
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Typography variant="subtitle1" component="h2" sx={{ flex: 1 }}>
          {props.title}
        </Typography>
        {props.hint && (
          <Typography variant="caption" color="text.secondary">
            {props.hint}
          </Typography>
        )}
        <IconButton aria-label="Close panel" size="small" onClick={props.onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      {props.children}
    </Box>
  );
}
