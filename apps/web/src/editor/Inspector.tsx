import { FONTS, getTemplate, resolveStyle } from "@cv/render";
import { PAGE_SIZES, type PageSize, type Section, type StyleTokens } from "@cv/schema";
import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Skeleton,
  Slider,
  Stack,
  Switch,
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

/** The font list, plus the current value when it is a custom stack the list doesn't know. */
function fontOptions(value: string) {
  return FONTS.some((f) => f.value === value)
    ? FONTS
    : [...FONTS, { label: (value.split(",")[0] ?? value).replaceAll("'", ""), value }];
}

/** A round colour swatch with a label; clicking opens the browser's colour picker. */
function ColorDot(props: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <Stack spacing={0.75} sx={{ alignItems: "center", width: 64 }}>
      <Box
        component="label"
        sx={{
          position: "relative",
          width: 32,
          height: 32,
          borderRadius: "50%",
          bgcolor: props.value,
          boxShadow: `0 0 0 1px ${tokens.line}`,
          cursor: "pointer",
          "&:focus-within": { outline: "2px solid #1b7cf5", outlineOffset: 2 },
        }}
      >
        <Box
          component="input"
          type="color"
          value={props.value}
          aria-label={`${props.label} colour`}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => props.onChange(e.target.value)}
          sx={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
        {props.label}
      </Typography>
    </Stack>
  );
}

export function Inspector(props: {
  cvId: string;
  state: State;
  selectedKey: string;
  section: Section | undefined;
  editSection: EditSection;
  onChangeTemplate: () => void;
  setStyle: (patch: Partial<StyleTokens>) => void;
  resetStyle: () => void;
  context: () => string;
  language: string;
  savedAt: number;
  onClose: () => void;
  onRestore: (versionId: string) => void;
  versionsRef: Ref<HTMLDivElement>;
}) {
  const { state, section } = props;
  const template = getTemplate(state.doc.template);
  const style = resolveStyle(state.doc);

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

      <Group title="Page style">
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

        <Typography sx={{ fontWeight: 800, mb: 1 }}>Font</Typography>
        <Stack spacing={1.25} sx={{ mb: 1.75 }}>
          <TextField
            select
            label="Header"
            value={style.headerFont}
            onChange={(e) => props.setStyle({ headerFont: e.target.value })}
          >
            {fontOptions(style.headerFont).map((f) => (
              <MenuItem key={f.value} value={f.value} sx={{ fontFamily: f.value }}>
                {f.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Body"
            value={style.font}
            onChange={(e) => props.setStyle({ font: e.target.value })}
          >
            {fontOptions(style.font).map((f) => (
              <MenuItem key={f.value} value={f.value} sx={{ fontFamily: f.value }}>
                {f.label}
              </MenuItem>
            ))}
          </TextField>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Body font size
            </Typography>
            <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
              <Slider
                min={10}
                max={18}
                step={1}
                value={style.fontSize}
                aria-label="Body font size"
                onChange={(_, v) => props.setStyle({ fontSize: v as number })}
              />
              <Typography sx={{ fontWeight: 800, minWidth: 40, textAlign: "right" }}>
                {style.fontSize}px
              </Typography>
            </Stack>
          </Box>
        </Stack>

        <Divider />
        <TextField
          select
          label="Page size"
          value={style.pageSize}
          onChange={(e) => props.setStyle({ pageSize: e.target.value as PageSize })}
          sx={{ my: 1.5 }}
        >
          {Object.entries(PAGE_SIZES).map(([id, p]) => (
            <MenuItem key={id} value={id}>
              {p.label} · {+(p.w / 10).toFixed(1)} × {+(p.h / 10).toFixed(1)} cm
            </MenuItem>
          ))}
        </TextField>
        <Divider />
        <FormControlLabel
          labelPlacement="start"
          sx={{ display: "flex", justifyContent: "space-between", mx: 0, my: 0.75 }}
          label={<Typography sx={{ fontWeight: 800 }}>Page numbers</Typography>}
          control={
            <Switch
              checked={style.pageNumbers}
              onChange={(e) => props.setStyle({ pageNumbers: e.target.checked })}
            />
          }
        />
        <Divider />

        <Stack
          direction="row"
          sx={{ alignItems: "center", justifyContent: "space-between", mt: 1.5, mb: 1.25 }}
        >
          <Typography sx={{ fontWeight: 800 }}>Colors</Typography>
          <Button size="small" onClick={props.resetStyle}>
            Reset to template
          </Button>
        </Stack>
        <Stack direction="row" sx={{ justifyContent: "space-between" }}>
          <ColorDot
            label="Primary"
            value={style.accent}
            onChange={(accent) => props.setStyle({ accent })}
          />
          <ColorDot
            label="Secondary"
            value={style.secondary}
            onChange={(secondary) => props.setStyle({ secondary })}
          />
          <ColorDot label="Link" value={style.link} onChange={(link) => props.setStyle({ link })} />
          <ColorDot
            label="Background"
            value={style.background}
            onChange={(background) => props.setStyle({ background })}
          />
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
