import FormatBold from "@mui/icons-material/FormatBold";
import FormatItalic from "@mui/icons-material/FormatItalic";
import FormatListBulleted from "@mui/icons-material/FormatListBulleted";
import { Paper, Popper, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { richExtensions } from "./richExtensions.ts";

/**
 * A rich-text editor that takes the place of one description block on the page, with a small
 * toolbar floating above it. The block's own markup is cleared while editing; the page redraws it
 * from the document once `onClose` is called.
 */
export function InlineRich(props: {
  host: HTMLElement;
  value: string;
  label: string;
  onChange: (html: string) => void;
  onClose: () => void;
  /** Escape (0) or Tab (1, -1) outside a list: leave for the block or the next/previous field. False: not handled. */
  onLeave?: (dir: -1 | 0 | 1) => boolean;
}) {
  const { host, value, label } = props;
  // The editor is created once; its callbacks must still reach the latest props.
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    host.replaceChildren();
    host.removeAttribute("data-blank");
    setReady(true);
  }, [host]);

  const editor = useEditor({
    extensions: richExtensions,
    content: value,
    autofocus: "end",
    editorProps: {
      attributes: { "aria-label": label, role: "textbox", "aria-multiline": "true" },
      handleKeyDown: (view, e) => {
        if (e.key === "Escape") return latest.current.onLeave?.(0) ?? false;
        if (e.key !== "Tab") return false;
        // In a list, Tab indents; Escape is the way out.
        const { $from } = view.state.selection;
        for (let d = $from.depth; d > 0; d--)
          if ($from.node(d).type.name === "listItem") return false;
        return latest.current.onLeave?.(e.shiftKey ? -1 : 1) ?? false;
      },
    },
    onUpdate: ({ editor }) => latest.current.onChange(editor.getHTML()),
    // The toolbar never takes focus (see onMouseDown below), so a blur always means leaving.
    onBlur: () => latest.current.onClose(),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor }) => [
      editor?.isActive("bold") ? "bold" : "",
      editor?.isActive("italic") ? "italic" : "",
      editor?.isActive("bulletList") ? "list" : "",
    ],
  });
  if (!ready || !editor) return null;

  const run = (fn: () => boolean) => () => fn();
  return (
    <>
      {createPortal(<EditorContent editor={editor} />, host)}
      <Popper open anchorEl={host} placement="top-start" sx={{ zIndex: "modal" }}>
        <Paper
          elevation={4}
          onMouseDown={(e) => e.preventDefault()}
          sx={{ mb: 1, p: 0.5, borderRadius: 2 }}
        >
          <ToggleButtonGroup
            size="small"
            value={active}
            aria-label="Formatting"
            sx={{ gap: 0.5, "& .MuiToggleButton-root": { border: 0, borderRadius: 1.5 } }}
          >
            <ToggleButton
              value="bold"
              aria-label="Bold"
              onClick={run(() => editor.chain().focus().toggleBold().run())}
            >
              <FormatBold fontSize="small" />
            </ToggleButton>
            <ToggleButton
              value="italic"
              aria-label="Italic"
              onClick={run(() => editor.chain().focus().toggleItalic().run())}
            >
              <FormatItalic fontSize="small" />
            </ToggleButton>
            <ToggleButton
              value="list"
              aria-label="Bulleted list"
              onClick={run(() => editor.chain().focus().toggleBulletList().run())}
            >
              <FormatListBulleted fontSize="small" />
            </ToggleButton>
          </ToggleButtonGroup>
        </Paper>
      </Popper>
    </>
  );
}
