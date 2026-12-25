import AddIcon from "@mui/icons-material/Add";
import { Button, ListSubheader, Menu, MenuItem } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { useState } from "react";
import { tokens } from "../../../styles/theme.ts";

/** A section the user can add: one of the three section types with a ready-made title. */
export type Preset = { type: "text" | "dated" | "skills"; label: string; side?: boolean };

const SUGGESTED: Preset[] = [
  { type: "skills", label: "Languages", side: true },
  { type: "dated", label: "Certifications" },
  { type: "dated", label: "Projects" },
  { type: "dated", label: "Awards" },
  { type: "dated", label: "Volunteering" },
  { type: "dated", label: "Publications" },
  { type: "text", label: "Interests", side: true },
  { type: "text", label: "References" },
];
const CUSTOM: Preset[] = [
  { type: "text", label: "Text section" },
  { type: "dated", label: "Entries with dates" },
  { type: "skills", label: "Skills list", side: true },
];

/** The dashed "Add section" button and the menu of sections it opens. */
export function AddSectionButton(props: { onAdd: (preset: Preset) => void; sx?: SxProps<Theme> }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const pick = (p: Preset) => () => {
    close();
    props.onAdd(p);
  };
  return (
    <>
      <Button
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={[
          {
            height: 44,
            borderStyle: "dashed",
            borderWidth: 1.5,
            color: "text.secondary",
            bgcolor: "transparent",
            "&:hover": { borderWidth: 1.5, borderStyle: "dashed", bgcolor: tokens.soft },
          },
          ...(Array.isArray(props.sx) ? props.sx : [props.sx]),
        ]}
      >
        Add section
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close}>
        <ListSubheader sx={{ lineHeight: "32px" }}>Suggested</ListSubheader>
        {SUGGESTED.map((p) => (
          <MenuItem key={p.label} onClick={pick(p)}>
            {p.label}
          </MenuItem>
        ))}
        <ListSubheader sx={{ lineHeight: "32px" }}>Custom</ListSubheader>
        {CUSTOM.map((p) => (
          <MenuItem key={p.label} onClick={pick({ ...p, label: "New section" })}>
            {p.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
