import { getTemplate } from "@cv/render";
import type { Section, StyleTokens } from "@cv/schema";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Button,
  Chip,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode, Ref } from "react";
import { api } from "../api.ts";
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
const SIZES = [11, 12, 13, 14, 15, 16];
const ACCENTS = ["#1f5f8b", "#1b7cf5", "#0f766e", "#1b2333", "#b3261e"];

export function Inspector(props: {
  cvId: string;
  state: State;
  selectedKey: string;
  section: Section | undefined;
  editSection: EditSection;
  onChangeTemplate: () => void;
  setStyle: (patch: Partial<StyleTokens>) => void;
  context: () => string;
  language: string;
  savedAt: number;
  onClose: () => void;
  onRestore: (versionId: string) => void;
  versionsRef: Ref<HTMLDivElement>;
}) {
  const { state, section } = props;
  const template = getTemplate(state.doc.template);
  const accent = state.doc.style.accent ?? template.defaults.accent;
  const font = state.doc.style.font ?? template.defaults.font;
  const size = state.doc.style.fontSize ?? 14;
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
          display: "flex",
          alignItems: "center",
        }}
      >
        <Typography variant="subtitle1" component="h2" sx={{ flex: 1 }}>
          Edit:{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            {section ? sectionLabel(section) : ""}
          </Box>
        </Typography>
        <IconButton aria-label="Close panel" size="small" onClick={props.onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {section && (
        <SectionForm
          id={props.selectedKey}
          section={section}
          editSection={props.editSection}
          context={props.context}
          language={props.language}
        />
      )}

      <Group title="Style">
        <Stack
          direction="row"
          sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.75 }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Template
            </Typography>
            <Typography sx={{ fontWeight: 800 }}>{template.name}</Typography>
          </Box>
          <Button size="small" variant="outlined" onClick={props.onChangeTemplate}>
            Change
          </Button>
        </Stack>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 96px", gap: 1.25, mb: 1.75 }}>
          <TextField
            select
            label="Font"
            value={font}
            onChange={(e) => props.setStyle({ font: e.target.value })}
          >
            {fonts.map((f) => (
              <MenuItem key={f.value} value={f.value} sx={{ fontFamily: f.value }}>
                {f.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Size"
            value={size}
            onChange={(e) => props.setStyle({ fontSize: Number(e.target.value) })}
          >
            {SIZES.map((n) => (
              <MenuItem key={n} value={n}>
                {n} px
              </MenuItem>
            ))}
          </TextField>
        </Box>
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
              onClick={() => props.setStyle({ accent: c })}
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
            component="label"
            title="Custom colour"
            sx={{
              position: "relative",
              width: 30,
              height: 30,
              display: "grid",
              placeItems: "center",
              borderRadius: "9px",
              border: "1.5px dashed #9aa8c4",
              color: "text.secondary",
              cursor: "pointer",
              "&:focus-within": { outline: "2px solid #1b7cf5", outlineOffset: 2 },
            }}
          >
            <AddIcon sx={{ fontSize: 18 }} />
            <Box
              component="input"
              type="color"
              value={accent}
              aria-label="Custom accent colour"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                props.setStyle({ accent: e.target.value })
              }
              sx={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }}
            />
          </Box>
        </Stack>
      </Group>

      <div ref={props.versionsRef}>
        <Versions cvId={props.cvId} onRestore={props.onRestore} savedAt={props.savedAt} />
      </div>
    </Box>
  );
}

const REASONS: Record<string, string> = { autosave: "Autosave", restore: "Before restore" };

/** "Today, 14:02", "Yesterday, 09:30" or "12 Dec, 09:30". */
function when(t: number | string): string {
  const d = new Date(t);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

function Versions(props: {
  cvId: string;
  onRestore: (versionId: string) => void;
  savedAt: number;
}) {
  const versions = useQuery({
    queryKey: ["versions", props.cvId],
    queryFn: () => api.versions(props.cvId),
  });
  const list = versions.data ?? [];
  return (
    <Group title="Versions" hint={versions.data ? `${list.length} saved` : undefined}>
      {versions.isPending && <Skeleton variant="rounded" height={44} />}
      {versions.error && <Typography color="error">Could not load versions.</Typography>}
      <Stack divider={<Box sx={{ borderTop: 1, borderColor: "divider" }} />}>
        <Row title="Now" when={when(props.savedAt)}>
          <Chip
            size="small"
            label="Current"
            sx={{ bgcolor: tokens.tint, color: "primary.dark", fontWeight: 800 }}
          />
        </Row>
        {list.map((v) => (
          <Row key={v.id} title={REASONS[v.reason] ?? v.reason} when={when(v.createdAt)}>
            <Button size="small" variant="outlined" onClick={() => props.onRestore(v.id)}>
              Restore
            </Button>
          </Row>
        ))}
      </Stack>
      {versions.data && list.length === 0 && (
        <Typography color="text.secondary" sx={{ mt: 1.5 }}>
          Earlier versions appear here: a snapshot is kept every ten minutes of editing, and before
          every restore.
        </Typography>
      )}
    </Group>
  );
}

function Row(props: { title: string; when: string; children: ReactNode }) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: "center", justifyContent: "space-between", py: 1.25, minHeight: 56 }}
    >
      <Box>
        <Typography sx={{ fontWeight: 700 }}>{props.title}</Typography>
        <Typography variant="caption" color="text.secondary">
          {props.when}
        </Typography>
      </Box>
      {props.children}
    </Stack>
  );
}
