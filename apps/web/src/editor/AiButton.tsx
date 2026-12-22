import type { AiTask } from "@cv/schema";
import { useRef, useState } from "react";
import { suggest } from "../api.ts";

const LABELS: Record<AiTask, string> = {
  summary: "Write with AI",
  improve: "Improve",
  proofread: "Proofread",
  skills: "Suggest skills",
};

/** Streams a suggestion into a box; nothing changes in the CV until the user clicks Insert. */
export function AiButton(props: {
  task: AiTask;
  input: () => { text: string; context?: string };
  onInsert: (text: string) => void;
}) {
  const [text, setText] = useState<string>();
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController>(undefined);

  async function run() {
    abort.current = new AbortController();
    setBusy(true);
    setText("");
    try {
      await suggest({ task: props.task, ...props.input() }, setText, abort.current.signal);
    } catch (e) {
      if (!abort.current.signal.aborted) setText(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function close() {
    abort.current?.abort();
    setText(undefined);
  }

  return (
    <span className="ai">
      <button type="button" className="ai-btn" onClick={run} disabled={busy}>
        ✦ {LABELS[props.task]}
      </button>
      {text !== undefined && (
        <div className="ai-box">
          <p className="ai-text">{text || "Thinking…"}</p>
          <button
            type="button"
            disabled={busy || !text}
            onClick={() => {
              props.onInsert(text);
              close();
            }}
          >
            Insert
          </button>
          <button type="button" className="link" onClick={close}>
            Discard
          </button>
        </div>
      )}
    </span>
  );
}
