import type { Section } from "@cv/schema";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import InsertLinkOutlined from "@mui/icons-material/InsertLinkOutlined";
import PhotoCameraOutlined from "@mui/icons-material/PhotoCameraOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import { Button, IconButton, Paper, Tooltip } from "@mui/material";

/** What the pointer is over: a section, one entry of it, or one field (the photo). */
export type Target = { section: string; item?: string; field?: string };

export type Action = {
  label: string;
  /** The word under the icon in the phone's action bar. */
  short: string;
  icon: React.ReactNode;
  disabled?: boolean;
  run: (button: HTMLElement) => void;
};

/** One small round button; a disabled one sits in a span so its tooltip still works. */
function Tool({ label, icon, disabled, run }: Action) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          size="small"
          aria-label={label}
          disabled={disabled}
          onClick={(e) => run(e.currentTarget)}
        >
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );
}

/** A row of buttons floating over the page, right-aligned on a rectangle. */
function Bar(props: { label: string; rect: DOMRect; top: number; actions: Action[] }) {
  return (
    <Paper
      elevation={4}
      role="toolbar"
      aria-label={props.label}
      sx={{
        position: "absolute",
        left: props.rect.right,
        top: props.top,
        transform: "translateX(-100%)",
        display: "flex",
        gap: 0.25,
        p: 0.25,
        borderRadius: 2,
        pointerEvents: "auto",
        zIndex: 2,
      }}
    >
      {props.actions.map((a) => (
        <Tool key={a.label} {...a} />
      ))}
    </Paper>
  );
}

export type ControlHandlers = {
  moveSection: (key: string, dir: -1 | 1) => void;
  duplicateSection: (key: string) => void;
  deleteSection: (key: string) => void;
  moveEntry: (section: string, item: string, dir: -1 | 1) => void;
  removeEntry: (section: string, item: string) => void;
  /** Open the link / level box under the button that was clicked. */
  openLink: (anchor: HTMLElement, section: string, item: string) => void;
  openLevel: (anchor: HTMLElement, section: string, item: string) => void;
  /** Open the AI box under the button that was clicked. */
  openAi: (
    anchor: HTMLElement,
    kind: "entry" | "text" | "skills",
    section: string,
    item?: string,
  ) => void;
  pickPhoto: () => void;
  removePhoto: () => void;
};

export type AiAction = {
  label: string;
  short: string;
  kind: "entry" | "text" | "skills";
  item?: string;
};

/** What can be done to the section under the pointer, and to its entry. */
export function actionsFor(props: {
  target: Target;
  section: Section;
  isFirst: boolean;
  isLast: boolean;
  on: ControlHandlers;
}) {
  const { target, section, on } = props;
  const key = target.section;
  const sectionActions: Action[] = [
    {
      label: "Move section up",
      short: "Up",
      icon: <ArrowUpward fontSize="small" />,
      disabled: props.isFirst,
      run: () => on.moveSection(key, -1),
    },
    {
      label: "Move section down",
      short: "Down",
      icon: <ArrowDownward fontSize="small" />,
      disabled: props.isLast,
      run: () => on.moveSection(key, 1),
    },
  ];
  if (section.type === "profile") {
    sectionActions.push({
      label: section.photo ? "Replace photo" : "Add photo",
      short: "Photo",
      icon: <PhotoCameraOutlined fontSize="small" />,
      run: () => on.pickPhoto(),
    });
    if (section.photo)
      sectionActions.push({
        label: "Remove picture",
        short: "Remove",
        icon: <DeleteOutlined fontSize="small" />,
        run: () => on.removePhoto(),
      });
  } else {
    sectionActions.push(
      {
        label: "Duplicate section",
        short: "Copy",
        icon: <ContentCopyOutlined fontSize="small" />,
        run: () => on.duplicateSection(key),
      },
      {
        label: "Delete section",
        short: "Delete",
        icon: <DeleteOutlined fontSize="small" />,
        run: () => on.deleteSection(key),
      },
    );
  }

  // The entry under the pointer, in sections that have entries.
  const list = section.type === "dated" || section.type === "skills" ? section.items : [];
  const at = target.item ? list.findIndex((i) => i.id === target.item) : -1;
  const item = target.item;
  const skills = section.type === "skills";
  const entryActions: Action[] =
    item && at >= 0
      ? [
          skills
            ? {
                label: "Skill level",
                short: "Level",
                icon: <TuneOutlined fontSize="small" />,
                run: (button) => on.openLevel(button, key, item),
              }
            : {
                label: "Edit link",
                short: "Link",
                icon: <InsertLinkOutlined fontSize="small" />,
                run: (button) => on.openLink(button, key, item),
              },
          {
            label: "Move entry up",
            short: "Up",
            icon: <ArrowUpward fontSize="small" />,
            disabled: at === 0,
            run: () => on.moveEntry(key, item, -1),
          },
          {
            label: "Move entry down",
            short: "Down",
            icon: <ArrowDownward fontSize="small" />,
            disabled: at === list.length - 1,
            run: () => on.moveEntry(key, item, 1),
          },
          {
            label: "Delete entry",
            short: "Delete",
            icon: <DeleteOutlined fontSize="small" />,
            run: () => on.removeEntry(key, item),
          },
        ]
      : [];

  // "Improve with AI" for an entry's or a text section's description, "Suggest skills" for skills.
  const ai: AiAction | undefined =
    section.type === "dated" && item && at >= 0
      ? { label: "Improve with AI", short: "Improve", kind: "entry", item }
      : section.type === "text"
        ? { label: "Improve with AI", short: "Improve", kind: "text" }
        : section.type === "skills"
          ? { label: "Suggest skills", short: "Suggest", kind: "skills" }
          : undefined;

  return { section: sectionActions, entry: entryActions, ai };
}

/** The bars that float over the page: one for the section under the pointer, one for its entry. */
export function Controls(props: {
  target: Target | undefined;
  rectOf: (t: Target) => DOMRect | undefined;
  section: Section | undefined;
  isFirst: boolean;
  isLast: boolean;
  on: ControlHandlers;
}) {
  const { target, section, on } = props;
  if (!target || !section) return null;
  const key = target.section;
  const rect = props.rectOf({ section: key });
  if (!rect) return null;

  const actions = actionsFor({ ...props, target, section });
  const { ai } = actions;
  const item = target.item;
  const itemRect = item && actions.entry.length ? props.rectOf({ section: key, item }) : undefined;
  // The button sits under the description it works on; skills have none, so under the section.
  const aiRect = !ai
    ? undefined
    : ai.kind === "skills"
      ? rect
      : (props.rectOf({ section: key, item: ai.item, field: "html" }) ?? itemRect ?? rect);

  const photoRect =
    target.field === "photo" && section.type === "profile" && section.photo
      ? props.rectOf({ section: key, field: "photo" })
      : undefined;

  return (
    <>
      <Bar
        label="Section"
        rect={rect}
        top={Math.max(-4, rect.top - 30)}
        actions={actions.section}
      />
      {item && itemRect && (
        <Bar
          label="Entry"
          rect={itemRect}
          top={Math.max(-4, itemRect.top - 14)}
          actions={actions.entry}
        />
      )}
      {ai && aiRect && (
        <Button
          size="small"
          variant="outlined"
          startIcon={<AutoAwesomeOutlined fontSize="small" />}
          onClick={(e) => on.openAi(e.currentTarget, ai.kind, key, ai.item)}
          sx={{
            position: "absolute",
            // Right-aligned and tucked into the gap below the block, so it covers as little of the next one as it can.
            left: aiRect.right,
            top: aiRect.bottom - 6,
            transform: "translateX(-100%)",
            minHeight: 0,
            py: 0.25,
            whiteSpace: "nowrap",
            width: "max-content",
            pointerEvents: "auto",
            zIndex: 2,
            bgcolor: "#fff",
            "&:hover": { bgcolor: "#eef4ff" },
          }}
        >
          {ai.label}
        </Button>
      )}
      {photoRect && (
        <Button
          size="small"
          variant="contained"
          color="inherit"
          startIcon={<DeleteOutlined fontSize="small" />}
          onClick={on.removePhoto}
          sx={{
            position: "absolute",
            left: photoRect.left + photoRect.width / 2,
            top: photoRect.top + photoRect.height / 2,
            transform: "translate(-50%, -50%)",
            pointerEvents: "auto",
            zIndex: 2,
            bgcolor: "#fff",
          }}
        >
          Remove picture
        </Button>
      )}
    </>
  );
}
