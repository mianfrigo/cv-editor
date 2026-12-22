import { getTemplate, templates } from "@cv/render";
import type { Section } from "@cv/schema";
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import type { Ref } from "react";
import { api, type Cv } from "../api.ts";
import { tokens } from "../theme.ts";
import { Group } from "../ui.tsx";
import { SectionForm } from "./SectionForm.tsx";
import { sectionLabel } from "./SectionRail.tsx";
import type { EditSection, State } from "./types.ts";

const FONTS = [
  { label: "Georgia (serif)", value: "Georgia, serif" },
  { label: "Segoe UI (sans)", value: "'Segoe UI', Helvetica, Arial, sans-serif" },
  { label: "Palatino (serif)", value: "'Palatino Linotype', Palatino, serif" },
  { label: "Arial (sans)", value: "Arial, Helvetica, sans-serif" },
];
const ACCENTS = ["#1f5f8b", "#1b7cf5", "#0f766e", "#1b2333", "#b3261e"];

export function Inspector(props: {
  cvId: string;
  state: State;
  selectedKey: string;
  section: Section | undefined;
  editSection: EditSection;
  setTemplate: (id: string) => void;
  setStyle: (key: "accent" | "font", value: string) => void;
  context: () => string;
  onRestore: (versionId: string) => void;
  versionsRef: Ref<HTMLDivElement>;
}) {
  const { state, section } = props;
  const template = getTemplate(state.doc.template);
  const accent = state.doc.style.accent ?? template.defaults.accent;
  const font = state.doc.style.font ?? template.defaults.font;
  const fonts = FONTS.some((f) => f.value === font)
    ? FONTS
    : [...FONTS, { label: font, value: font }];

  return (
    <Box
      component="aside"
      aria-label="Inspector"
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
        }}
      >
        <Typography variant="subtitle1" component="h2">
          Edit:{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            {section ? sectionLabel(section) : ""}
          </Box>
        </Typography>
      </Box>

      {section && (
        <SectionForm
          id={props.selectedKey}
          section={section}
          editSection={props.editSection}
          context={props.context}
        />
      )}

      <Group title="Style">
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={state.doc.template}
          aria-label="Template"
          onChange={(_, v: string | null) => v && props.setTemplate(v)}
          sx={{ mb: 1.75, bgcolor: "#fff" }}
        >
          {templates.map((t) => (
            <ToggleButton key={t.id} value={t.id}>
              {t.name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <TextField
          select
          label="Font"
          value={font}
          onChange={(e) => props.setStyle("font", e.target.value)}
          sx={{ mb: 1.75 }}
        >
          {fonts.map((f) => (
            <MenuItem key={f.value} value={f.value} sx={{ fontFamily: f.value }}>
              {f.label}
            </MenuItem>
          ))}
        </TextField>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
          Accent
        </Typography>
        <Stack
          direction="row"
          spacing={1.25}
          sx={{ mt: 0.75 }}
          role="group"
          aria-label="Accent colour"
        >
          {[...new Set([template.defaults.accent, ...ACCENTS])].map((c) => (
            <Box
              key={c}
              component="button"
              type="button"
              aria-label={`Accent ${c}`}
              aria-pressed={c.toLowerCase() === accent.toLowerCase()}
              onClick={() => props.setStyle("accent", c)}
              sx={{
                width: 30,
                height: 30,
                borderRadius: "9px",
                border: "2px solid #fff",
                bgcolor: c,
                cursor: "pointer",
                p: 0,
                boxShadow:
                  c.toLowerCase() === accent.toLowerCase()
                    ? "0 0 0 2px #1b7cf5"
                    : `0 0 0 1px ${tokens.line}`,
              }}
            />
          ))}
          <Box
            component="input"
            type="color"
            value={accent}
            aria-label="Custom accent colour"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              props.setStyle("accent", e.target.value)
            }
            sx={{
              width: 30,
              height: 30,
              p: 0,
              border: 0,
              bgcolor: "transparent",
              cursor: "pointer",
            }}
          />
        </Stack>
      </Group>

      <div ref={props.versionsRef}>
        <Versions cvId={props.cvId} onRestore={props.onRestore} />
      </div>
    </Box>
  );
}

function Versions({ cvId, onRestore }: { cvId: string; onRestore: (versionId: string) => void }) {
  const versions = useQuery({ queryKey: ["versions", cvId], queryFn: () => api.versions(cvId) });
  const list = versions.data ?? [];
  return (
    <Group title="Versions" hint={versions.data ? `${list.length} saved` : undefined}>
      {versions.isPending && <Skeleton variant="rounded" height={44} />}
      {versions.error && <Typography color="error">Could not load versions.</Typography>}
      {versions.data && list.length === 0 && (
        <Typography color="text.secondary">
          No earlier versions yet. A snapshot is kept every ten minutes of editing, and before every
          restore.
        </Typography>
      )}
      <Stack divider={<Box sx={{ borderTop: 1, borderColor: "divider" }} />}>
        {list.map((v) => (
          <Stack
            key={v.id}
            direction="row"
            sx={{ alignItems: "center", justifyContent: "space-between", py: 1 }}
          >
            <Box>
              <Typography sx={{ fontWeight: 600 }}>
                {new Date(v.createdAt).toLocaleString()}
              </Typography>
              <Chip
                size="small"
                label={v.reason}
                sx={{ height: 20, fontSize: 12, bgcolor: tokens.tint, color: "primary.dark" }}
              />
            </Box>
            <Button size="small" variant="outlined" onClick={() => onRestore(v.id)}>
              Restore
            </Button>
          </Stack>
        ))}
      </Stack>
    </Group>
  );
}

export type { Cv };
