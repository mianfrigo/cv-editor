import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../services/api.ts";
import { ageLabel, groupVersions } from "../utils/versionGroups.ts";
import { Panel } from "./Panel.tsx";

const REASONS: Record<string, string> = { autosave: "Autosave", restore: "Before restore" };

/** The time, with as much of the date as its heading does not already say. */
function when(t: number | string, group: string): string {
  const d = new Date(t);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (group === "Today" || group === "Yesterday") return time;
  const day = d.toLocaleDateString(
    [],
    group === "This week" ? { weekday: "long" } : { day: "numeric", month: "short" },
  );
  return `${day}, ${time}`;
}

/** "Today, 14:02", "Yesterday, 09:30" or "12 Dec, 09:30". */
function savedWhen(t: number): string {
  const label = ageLabel(t, new Date());
  if (label === "Today" || label === "Yesterday") return `${label}, ${when(t, label)}`;
  return when(t, label);
}

export function VersionsPanel(props: {
  cvId: string;
  onRestore: (versionId: string) => void;
  savedAt: number;
  onClose: () => void;
}) {
  const versions = useQuery({
    queryKey: ["versions", props.cvId],
    queryFn: () => api.versions(props.cvId),
  });
  const list = versions.data ?? [];
  // The newest group starts open; the others open when asked.
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <Panel
      label="Version history"
      title="Version history"
      hint={versions.data ? `${list.length} saved` : undefined}
      onClose={props.onClose}
    >
      <Box sx={{ px: 2.5, pt: 1 }}>
        {versions.isPending && <Skeleton variant="rounded" height={44} />}
        {versions.error && <Typography color="error">Could not load versions.</Typography>}
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start", py: 1.25 }}>
          {/* Level with the first line, not the middle of both. */}
          <Dot sx={{ bgcolor: "success.main", borderColor: "success.main", mt: "7px" }} />
          <Box>
            <Typography sx={{ fontWeight: 700 }}>Current version</Typography>
            <Typography variant="caption" color="text.secondary">
              {savedWhen(props.savedAt)}
            </Typography>
          </Box>
        </Stack>
        {groupVersions(list, new Date()).map((group, i) => (
          <Accordion
            key={group.label}
            expanded={open[group.label] ?? i === 0}
            onChange={(_, expanded) => setOpen((o) => ({ ...o, [group.label]: expanded }))}
            disableGutters
            elevation={0}
            square
            sx={{
              bgcolor: "transparent",
              borderTop: 1,
              borderColor: "divider",
              "&::before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 0 }}>
              <Stack component="span" direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                <Dot sx={{ borderColor: "primary.main" }} />
                <Typography component="span" sx={{ fontWeight: 700 }}>
                  {group.label}
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ px: 0, pt: 0, pl: 3 }}>
              {group.items.map((v) => (
                <Row
                  key={v.id}
                  title={REASONS[v.reason] ?? v.reason}
                  when={when(v.createdAt, group.label)}
                  onRestore={() => props.onRestore(v.id)}
                />
              ))}
            </AccordionDetails>
          </Accordion>
        ))}
        {versions.data && list.length === 0 && (
          <Typography color="text.secondary" sx={{ mt: 1.5 }}>
            Earlier versions appear here: a snapshot is kept every ten minutes of editing, and
            before every restore.
          </Typography>
        )}
      </Box>
    </Panel>
  );
}

function Dot({ sx }: { sx: object }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: "50%", border: 2, ...sx }}
    />
  );
}

function Row(props: { title: string; when: string; onRestore: () => void }) {
  return (
    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", py: 0.75 }}>
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {props.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {props.when}
        </Typography>
      </Box>
      <Button size="small" variant="outlined" onClick={props.onRestore}>
        Restore
      </Button>
    </Stack>
  );
}
