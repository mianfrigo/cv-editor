import type { Section } from "@cv/schema";
import AddIcon from "@mui/icons-material/Add";
import {
  Box,
  Button,
  ButtonBase,
  ListSubheader,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { tokens } from "../theme.ts";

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

export const sectionLabel = (s: Section) => (s.type === "profile" ? "Profile" : s.label);

const line = (w: string, strong = false) => (
  <Box
    sx={{
      height: strong ? 7 : 5,
      width: w,
      borderRadius: 3,
      bgcolor: strong ? "#8fa3c6" : "#cdd6e6",
      mb: 0.75,
    }}
  />
);

/** A tiny sketch of what the section looks like on the page. */
function Sketch({ type }: { type: Section["type"] }) {
  switch (type) {
    case "profile":
      return (
        <>
          {line("60%", true)}
          {line("84%")}
          {line("48%")}
        </>
      );
    case "text":
      return (
        <>
          {line("60%", true)}
          {line("84%")}
          {line("84%")}
          {line("48%")}
        </>
      );
    case "dated":
      return (
        <>
          {line("60%", true)}
          {line("84%")}
          {line("48%")}
          {line("60%", true)}
          {line("84%")}
        </>
      );
    case "skills":
      return (
        <>
          {line("60%", true)}
          <Stack direction="row" spacing={0.5}>
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} sx={{ width: 28, height: 11, borderRadius: 3, bgcolor: "#dbe5f6" }} />
            ))}
          </Stack>
        </>
      );
  }
}

export function SectionRail(props: {
  items: { key: string; section: Section }[];
  selected: string;
  onSelect: (key: string) => void;
  onAdd: (preset: Preset) => void;
}) {
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  return (
    <Box
      component="nav"
      aria-label="Sections"
      sx={{
        p: 2,
        overflow: "auto",
        borderRight: { lg: 1 },
        borderBottom: { xs: 1, lg: 0 },
        borderColor: "divider",
      }}
    >
      <Typography
        variant="subtitle1"
        component="h2"
        sx={{ mb: 1.75, display: { xs: "none", lg: "block" } }}
      >
        Sections
      </Typography>
      <Stack direction={{ xs: "row", lg: "column" }} spacing={2}>
        {props.items.map(({ key, section }, i) => {
          const on = key === props.selected;
          return (
            <ButtonBase
              key={key}
              onClick={() => props.onSelect(key)}
              aria-current={on ? "true" : undefined}
              sx={{
                display: "block",
                textAlign: "left",
                borderRadius: 3,
                flex: "none",
                width: { xs: 132, lg: "100%" },
              }}
            >
              <Box
                sx={{
                  position: "relative",
                  height: 92,
                  p: 1.5,
                  overflow: "hidden",
                  bgcolor: "#fff",
                  borderRadius: 3,
                  border: "1.5px solid",
                  borderColor: on ? "primary.main" : "divider",
                  boxShadow: on ? `0 0 0 3px ${tokens.tint}` : "none",
                  transition: "box-shadow .15s, border-color .15s",
                }}
              >
                <Box
                  sx={{
                    position: "absolute",
                    top: -1,
                    left: -1,
                    width: 22,
                    height: 20,
                    display: "grid",
                    placeItems: "center",
                    bgcolor: "primary.main",
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 800,
                    borderRadius: "12px 0 8px 0",
                  }}
                >
                  {i + 1}
                </Box>
                <Box sx={{ pt: 0.5 }}>
                  <Sketch type={section.type} />
                </Box>
              </Box>
              <Typography
                sx={{
                  mt: 0.75,
                  fontSize: 13,
                  fontWeight: 700,
                  color: on ? "text.primary" : "text.secondary",
                }}
              >
                {sectionLabel(section)}
              </Typography>
            </ButtonBase>
          );
        })}
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={(e) => setMenu(e.currentTarget)}
          sx={{
            flex: "none",
            width: { xs: 160, lg: "100%" },
            height: 44,
            borderStyle: "dashed",
            borderWidth: 1.5,
            color: "text.secondary",
            bgcolor: "transparent",
            "&:hover": { borderWidth: 1.5, borderStyle: "dashed", bgcolor: tokens.soft },
          }}
        >
          Add section
        </Button>
      </Stack>
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        <ListSubheader sx={{ lineHeight: "32px" }}>Suggested</ListSubheader>
        {SUGGESTED.map((p) => (
          <MenuItem
            key={p.label}
            onClick={() => {
              setMenu(null);
              props.onAdd(p);
            }}
          >
            {p.label}
          </MenuItem>
        ))}
        <ListSubheader sx={{ lineHeight: "32px" }}>Custom</ListSubheader>
        {CUSTOM.map((p) => (
          <MenuItem
            key={p.label}
            onClick={() => {
              setMenu(null);
              props.onAdd({ ...p, label: "New section" });
            }}
          >
            {p.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
