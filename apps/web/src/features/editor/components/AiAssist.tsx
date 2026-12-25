import type { AiTask } from "@cv/schema";
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { suggest } from "../../../services/api.ts";
import { diffWords, type Piece } from "../utils/diff.ts";

const LABELS: Record<AiTask, string> = {
  summary: "Write",
  improve: "Improve",
  proofread: "Proofread",
  skills: "Suggest skills",
};

/** The old wording struck through and the new wording highlighted, so the change is easy to judge. */
function Diff({ pieces }: { pieces: Piece[] }) {
  return (
    <Typography component="div" sx={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
      {pieces.map((p, i) =>
        p.kind === "same" ? (
          p.text
        ) : p.kind === "del" ? (
          <Box
            // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never reorder
            key={i}
            component="del"
            sx={{ color: "text.secondary", textDecorationColor: "#c73a3a" }}
          >
            {p.text}
          </Box>
        ) : (
          <Box
            // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never reorder
            key={i}
            component="ins"
            sx={{ textDecoration: "none", bgcolor: "#d9f3e7", color: "#0b5d40", borderRadius: 0.5 }}
          >
            {p.text}
          </Box>
        ),
      )}
    </Typography>
  );
}

/**
 * Task chips that stream a suggestion into a box. Nothing changes in the CV until the user
 * presses "Use this".
 */
export function AiAssist(props: {
  tasks: AiTask[];
  input: (task: AiTask) => { text: string; context?: string };
  onInsert: (task: AiTask, text: string) => void;
  language?: string;
  /** Run this task once as soon as the box appears. */
  autoRun?: AiTask;
  /** The user pressed Dismiss. */
  onDismiss?: () => void;
}) {
  const [task, setTask] = useState<AiTask>();
  const [before, setBefore] = useState("");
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
      const input = props.input(t);
      setBefore(input.text);
      await suggest({ task: t, ...input, language: props.language }, setText, ctl.signal);
    } catch (e) {
      if (!ctl.signal.aborted) setError((e as Error).message);
    } finally {
      if (abort.current === ctl) setBusy(false);
    }
  }

  // Start the task when the box appears, and stop the stream if the box goes away mid-way.
  // biome-ignore lint/correctness/useExhaustiveDependencies: meant to run only when the box first appears
  useEffect(() => {
    if (props.autoRun) void run(props.autoRun);
    return () => abort.current?.abort();
  }, []);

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
            sx={{ bgcolor: task === t ? undefined : "#fff", height: 34, px: 0.5, fontSize: 14 }}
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
            (() => {
              const pieces =
                !busy && text && (task === "improve" || task === "proofread" || task === "summary")
                  ? diffWords(before, text)
                  : undefined;
              return pieces ? (
                <Diff pieces={pieces} />
              ) : (
                <Typography sx={{ whiteSpace: "pre-wrap", minHeight: 22 }}>
                  {text || (busy ? "Thinking…" : "")}
                </Typography>
              );
            })()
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
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                close();
                props.onDismiss?.();
              }}
            >
              Dismiss
            </Button>
          </Box>
        </Paper>
      )}
    </Stack>
  );
}
