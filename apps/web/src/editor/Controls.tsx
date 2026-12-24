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

type Action = { label: string; icon: React.ReactNode; disabled?: boolean; run: () => void };

/** One small round button; a disabled one sits in a span so its tooltip still works. */
function Tool({ label, icon, disabled, run }: Action) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton size="small" aria-label={label} disabled={disabled} onClick={run}>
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

/** The bars that float over the page: one for the section under the pointer, one for its entry. */
export function Controls(props: {
  target: Target | undefined;
  rectOf: (t: Target) => DOMRect | undefined;
  section: Section | undefined;
  isFirst: boolean;
  isLast: boolean;
  on: {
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
}) {
  const { target, section, on } = props;
  if (!target || !section) return null;
  const key = target.section;
  const rect = props.rectOf({ section: key });
  if (!rect) return null;

  const sectionActions: Action[] = [
    {
      label: "Move section up",
      icon: <ArrowUpward fontSize="small" />,
      disabled: props.isFirst,
      run: () => on.moveSection(key, -1),
    },
    {
      label: "Move section down",
      icon: <ArrowDownward fontSize="small" />,
      disabled: props.isLast,
      run: () => on.moveSection(key, 1),
    },
  ];
  if (section.type === "profile") {
    sectionActions.push({
      label: section.photo ? "Replace photo" : "Add photo",
      icon: <PhotoCameraOutlined fontSize="small" />,
      run: on.pickPhoto,
    });
    if (section.photo)
      sectionActions.push({
        label: "Remove picture",
        icon: <DeleteOutlined fontSize="small" />,
        run: on.removePhoto,
      });
  } else {
    sectionActions.push(
      {
        label: "Duplicate section",
        icon: <ContentCopyOutlined fontSize="small" />,
        run: () => on.duplicateSection(key),
      },
      {
        label: "Delete section",
        icon: <DeleteOutlined fontSize="small" />,
        run: () => on.deleteSection(key),
      },
    );
  }

  // The entry under the pointer, in sections that have entries.
  const list = section.type === "dated" || section.type === "skills" ? section.items : [];
  const at = target.item ? list.findIndex((i) => i.id === target.item) : -1;
  const item = target.item;
  const itemRect = item && at >= 0 ? props.rectOf({ section: key, item }) : undefined;
  const skills = section.type === "skills";
  const entryActions: Action[] = item
    ? [
        {
          label: "Move entry up",
          icon: <ArrowUpward fontSize="small" />,
          disabled: at === 0,
          run: () => on.moveEntry(key, item, -1),
        },
        {
          label: "Move entry down",
          icon: <ArrowDownward fontSize="small" />,
          disabled: at === list.length - 1,
          run: () => on.moveEntry(key, item, 1),
        },
        {
          label: "Delete entry",
          icon: <DeleteOutlined fontSize="small" />,
          run: () => on.removeEntry(key, item),
        },
      ]
    : [];

  // "Improve with AI" under the description of the entry or text section, "Suggest skills" under skills.
  const ai:
    | { label: string; rect: DOMRect; kind: "entry" | "text" | "skills"; item?: string }
    | undefined =
    section.type === "dated" && item && itemRect
      ? {
          label: "Improve with AI",
          kind: "entry",
          item,
          rect: props.rectOf({ section: key, item, field: "html" }) ?? itemRect,
        }
      : section.type === "text"
        ? {
            label: "Improve with AI",
            kind: "text",
            rect: props.rectOf({ section: key, field: "html" }) ?? rect,
          }
        : section.type === "skills"
          ? { label: "Suggest skills", kind: "skills", rect }
          : undefined;

  const photoRect =
    target.field === "photo" && section.type === "profile" && section.photo
      ? props.rectOf({ section: key, field: "photo" })
      : undefined;

  return (
    <>
      <Bar label="Section" rect={rect} top={Math.max(-4, rect.top - 30)} actions={sectionActions} />
      {item && itemRect && (
        <EntryBar
          rect={itemRect}
          lead={
            skills
              ? { label: "Skill level", icon: <TuneOutlined fontSize="small" /> }
              : { label: "Edit link", icon: <InsertLinkOutlined fontSize="small" /> }
          }
          onLead={(el) => (skills ? on.openLevel : on.openLink)(el, key, item)}
          actions={entryActions}
        />
      )}
      {ai && (
        <Button
          size="small"
          variant="outlined"
          startIcon={<AutoAwesomeOutlined fontSize="small" />}
          onClick={(e) => on.openAi(e.currentTarget, ai.kind, key, ai.item)}
          sx={{
            position: "absolute",
            // Right-aligned and tucked into the gap below the block, so it covers as little of the next one as it can.
            left: ai.rect.right,
            top: ai.rect.bottom - 6,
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

/** The entry's bar; its first button opens a box, so it hands the clicked button on to anchor it. */
function EntryBar(props: {
  rect: DOMRect;
  lead: { label: string; icon: React.ReactNode };
  onLead: (anchor: HTMLElement) => void;
  actions: Action[];
}) {
  return (
    <Paper
      elevation={4}
      role="toolbar"
      aria-label="Entry"
      sx={{
        position: "absolute",
        left: props.rect.right,
        top: Math.max(-4, props.rect.top - 14),
        transform: "translateX(-100%)",
        display: "flex",
        gap: 0.25,
        p: 0.25,
        borderRadius: 2,
        pointerEvents: "auto",
        zIndex: 2,
      }}
    >
      <Tooltip title={props.lead.label}>
        <IconButton
          size="small"
          aria-label={props.lead.label}
          onClick={(e) => props.onLead(e.currentTarget)}
        >
          {props.lead.icon}
        </IconButton>
      </Tooltip>
      {props.actions.map((a) => (
        <Tool key={a.label} {...a} />
      ))}
    </Paper>
  );
}
