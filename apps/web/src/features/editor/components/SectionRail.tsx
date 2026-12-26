import type { Section } from "@cv/schema";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { tokens } from "../../../styles/theme.ts";
import { AddSectionButton, type Preset } from "./AddSectionMenu.tsx";

const sectionLabel = (s: Section) => (s.type === "profile" ? "Profile" : s.label);

/** Bar widths of each section's sketch. A 60% bar stands for a heading. */
const LINES: Record<Section["type"], string[]> = {
  profile: ["60%", "84%", "48%"],
  text: ["60%", "84%", "84%", "48%"],
  dated: ["60%", "84%", "48%", "60%", "84%"],
  skills: ["60%"],
};

/** A tiny sketch of what the section looks like on the page. */
function Sketch({ type }: { type: Section["type"] }) {
  return (
    <>
      {LINES[type].map((width, i) => (
        <Box
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
          key={i}
          sx={{
            height: width === "60%" ? 7 : 5,
            width,
            borderRadius: 3,
            bgcolor: width === "60%" ? "#8fa3c6" : "#cdd6e6",
            mb: 0.75,
          }}
        />
      ))}
      {type === "skills" && (
        <Stack direction="row" spacing={0.5}>
          {[0, 1, 2, 3].map((i) => (
            <Box key={i} sx={{ width: 28, height: 11, borderRadius: 3, bgcolor: "#dbe5f6" }} />
          ))}
        </Stack>
      )}
    </>
  );
}

export function SectionRail(props: {
  items: { key: string; section: Section }[];
  selected: string;
  onSelect: (key: string) => void;
  onAdd: (preset: Preset) => void;
}) {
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
                borderRadius: "12px",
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
                  borderRadius: "12px",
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
        <AddSectionButton
          onAdd={props.onAdd}
          sx={{ flex: "none", width: { xs: 160, lg: "100%" } }}
        />
      </Stack>
    </Box>
  );
}
