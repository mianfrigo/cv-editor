import type { AiTask, CvDoc } from "@cv/schema";
import { Box, Popover } from "@mui/material";
import { AiAssist } from "./AiAssist.tsx";
import { cvToText, htmlToText, textToHtml } from "./text.ts";

const newId = () => crypto.randomUUID().slice(0, 8);

/**
 * The AI box that opens under an entry or section on the page. It asks for the same things the
 * side form does and changes the CV only when the user presses "Use this".
 */
export function AiPopover(props: {
  anchor: HTMLElement | null;
  kind: "entry" | "text" | "skills";
  section: string;
  item?: string;
  doc: CvDoc;
  language: string;
  edit: (fn: (d: CvDoc) => void) => void;
  onClose: () => void;
}) {
  const { kind, section, item, doc, edit } = props;
  const s = doc.sections[section];
  const entry = s?.type === "dated" ? s.items.find((i) => i.id === item) : undefined;
  const context = () => cvToText(doc);

  let body: React.ReactNode = null;
  if (kind === "entry" && entry) {
    body = (
      <AiAssist
        tasks={["improve"]}
        autoRun="improve"
        language={props.language}
        input={() => ({ text: htmlToText(entry.html) || entry.title, context: context() })}
        onInsert={(_, text) => {
          edit((d) => {
            const sec = d.sections[section];
            const it = sec?.type === "dated" ? sec.items.find((i) => i.id === item) : undefined;
            if (it) it.html = textToHtml(text);
          });
          props.onClose();
        }}
        onDismiss={props.onClose}
      />
    );
  } else if (kind === "text" && s?.type === "text") {
    const tasks: AiTask[] = ["summary", "improve", "proofread"];
    body = (
      <AiAssist
        tasks={tasks}
        language={props.language}
        input={(task) =>
          task === "summary"
            ? { text: htmlToText(s.html) || "(empty)", context: context() }
            : { text: htmlToText(s.html) || "(empty)" }
        }
        onInsert={(_, text) => {
          edit((d) => {
            const sec = d.sections[section];
            if (sec?.type === "text") sec.html = textToHtml(text);
          });
          props.onClose();
        }}
      />
    );
  } else if (kind === "skills" && s?.type === "skills") {
    body = (
      <AiAssist
        tasks={["skills"]}
        autoRun="skills"
        language={props.language}
        input={() => ({
          text: s.items.map((i) => i.name).join(", ") || "(none yet)",
          context: context(),
        })}
        onInsert={(_, text) => {
          edit((d) => {
            const sec = d.sections[section];
            if (sec?.type !== "skills") return;
            for (const name of text
              .split(",")
              .map((n) => n.trim())
              .filter(Boolean))
              if (!sec.items.some((i) => i.name.toLowerCase() === name.toLowerCase()))
                sec.items.push({ id: newId(), name: name.slice(0, 200), level: 3 });
          });
          props.onClose();
        }}
        onDismiss={props.onClose}
      />
    );
  }

  return (
    <Popover
      open={!!props.anchor && !!body}
      anchorEl={props.anchor}
      onClose={props.onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      transformOrigin={{ vertical: "top", horizontal: "left" }}
    >
      <Box sx={{ p: 2, width: 400, maxWidth: "calc(100vw - 32px)" }}>{body}</Box>
    </Popover>
  );
}
