import FormatBold from "@mui/icons-material/FormatBold";
import FormatItalic from "@mui/icons-material/FormatItalic";
import FormatListBulleted from "@mui/icons-material/FormatListBulleted";
import { Box, Paper, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";

const extensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
  }),
];

export function RichText({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (html: string) => void;
  label: string;
}) {
  const editor = useEditor({
    extensions,
    content: value,
    editorProps: { attributes: { "aria-label": label, role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor }) => [
      editor?.isActive("bold") ? "bold" : "",
      editor?.isActive("italic") ? "italic" : "",
      editor?.isActive("bulletList") ? "list" : "",
    ],
  });

  // Text replaced from outside (AI insert, version restore).
  useEffect(() => {
    if (editor && value !== editor.getHTML())
      editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  if (!editor) return null;
  return (
    <Paper
      variant="outlined"
      sx={{
        bgcolor: "#fff",
        borderRadius: 2.5,
        "&:focus-within": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -1 },
      }}
    >
      <ToggleButtonGroup
        size="small"
        value={active}
        aria-label="Formatting"
        sx={{
          p: 0.75,
          pb: 0,
          gap: 0.5,
          "& .MuiToggleButton-root": { border: 0, borderRadius: 1.5 },
        }}
      >
        <ToggleButton
          value="bold"
          aria-label="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <FormatBold fontSize="small" />
        </ToggleButton>
        <ToggleButton
          value="italic"
          aria-label="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <FormatItalic fontSize="small" />
        </ToggleButton>
        <ToggleButton
          value="list"
          aria-label="Bulleted list"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <FormatListBulleted fontSize="small" />
        </ToggleButton>
      </ToggleButtonGroup>
      <Box
        sx={{
          px: 1.5,
          py: 1,
          minHeight: 96,
          maxHeight: 176,
          overflowY: "auto",
          fontSize: 14,
          lineHeight: 1.55,
          "& .tiptap": { outline: "none", minHeight: 80 },
          "& .tiptap p": { m: 0, mb: 0.75 },
          "& .tiptap ul": { m: 0, pl: 2.5 },
        }}
      >
        <EditorContent editor={editor} />
      </Box>
    </Paper>
  );
}
