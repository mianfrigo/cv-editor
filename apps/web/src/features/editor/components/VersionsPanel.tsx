import { Box, Button, Chip, Skeleton, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api } from "../../../services/api.ts";
import { tokens } from "../../../styles/theme.ts";
import { Panel } from "./Panel.tsx";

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
            Earlier versions appear here: a snapshot is kept every ten minutes of editing, and
            before every restore.
          </Typography>
        )}
      </Box>
    </Panel>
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
