import type { AiTask } from "@cv/schema";
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { useRef, useState } from "react";
import { suggest } from "../api.ts";

const LABELS: Record<AiTask, string> = {
  summary: "Write",
  improve: "Improve",
  proofread: "Proofread",
  skills: "Suggest skills",
};

/**
 * Task chips that stream a suggestion into a box. Nothing changes in the CV until the user
 * presses "Use this".
 */
export function AiAssist(props: {
  tasks: AiTask[];
  input: (task: AiTask) => { text: string; context?: string };
  onInsert: (task: AiTask, text: string) => void;
}) {
  const [task, setTask] = useState<AiTask>();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController>(undefined);

  async function run(t: AiTask) {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setTask(t);
    setText("");
    setError("");
    setBusy(true);
    try {
      await suggest({ task: t, ...props.input(t) }, setText, ctl.signal);
    } catch (e) {
      if (!ctl.signal.aborted) setError((e as Error).message);
    } finally {
      if (abort.current === ctl) setBusy(false);
    }
  }

  function close() {
    abort.current?.abort();
    setTask(undefined);
    setText("");
    setError("");
    setBusy(false);
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
        {props.tasks.map((t) => (
          <Chip
            key={t}
            label={LABELS[t]}
            clickable
            disabled={busy}
            color={task === t ? "secondary" : "default"}
            variant={task === t ? "filled" : "outlined"}
            onClick={() => run(t)}
            sx={{ bgcolor: task === t ? undefined : "#fff", height: 32 }}
          />
        ))}
      </Stack>
      {task && (
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }} aria-live="polite">
          {busy && <LinearProgress sx={{ mb: 1.25, borderRadius: 1 }} />}
          {error ? (
            <Alert
              severity="error"
              action={
                <Button size="small" onClick={() => run(task)}>
                  Retry
                </Button>
              }
            >
              {error}
            </Alert>
          ) : (
            <Typography sx={{ whiteSpace: "pre-wrap", minHeight: 22 }}>
              {text || (busy ? "Thinking…" : "")}
            </Typography>
          )}
          <Box sx={{ display: "flex", gap: 1, mt: 1.5 }}>
            <Button
              size="small"
              variant="contained"
              disabled={busy || !text}
              onClick={() => {
                props.onInsert(task, text);
                close();
              }}
            >
              Use this
            </Button>
            <Button size="small" variant="outlined" onClick={close}>
              Dismiss
            </Button>
          </Box>
        </Paper>
      )}
    </Stack>
  );
}
