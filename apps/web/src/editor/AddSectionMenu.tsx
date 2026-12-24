import { ListSubheader, Menu, MenuItem } from "@mui/material";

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

/** The menu of sections that can be added, anchored to the button that opened it. */
export function AddSectionMenu(props: {
  anchor: HTMLElement | null;
  onClose: () => void;
  onAdd: (preset: Preset) => void;
}) {
  const pick = (p: Preset) => () => {
    props.onClose();
    props.onAdd(p);
  };
  return (
    <Menu anchorEl={props.anchor} open={!!props.anchor} onClose={props.onClose}>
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
  );
}
