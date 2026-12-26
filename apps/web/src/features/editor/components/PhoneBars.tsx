import { renderParts } from "@cv/render";
import { type CvDoc, LANGUAGES } from "@cv/schema";
import ArrowBack from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import FormatListBulleted from "@mui/icons-material/FormatListBulleted";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import PaletteOutlined from "@mui/icons-material/PaletteOutlined";
import Redo from "@mui/icons-material/Redo";
import Undo from "@mui/icons-material/Undo";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  IconButton,
  InputBase,
  ListSubheader,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import { type ReactNode, useMemo, useState } from "react";
import { dotted } from "../../../styles/theme.ts";
import type { Action, AiAction } from "./Controls.tsx";
import { PageCanvas } from "./PageCanvas.tsx";

/** The phone editor's one-row top bar. */
export function PhoneTopBar(props: {
  title: string;
  onTitle: (title: string) => void;
  status: string;
  failed: boolean;
  exporting: boolean;
  onExport: () => void;
  onBack: () => void;
  template: string;
  onTemplate: () => void;
  onHistory: () => void;
  language: string;
  onLanguage: (code: string) => void;
}) {
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const run = (fn: () => void) => () => {
    setMenu(null);
    fn();
  };
  return (
    <Box
      component="header"
      sx={{
        flex: "none",
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        height: 60,
        px: 1,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <IconButton aria-label="All CVs" onClick={props.onBack} sx={{ width: 44, height: 44 }}>
        <ArrowBack />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <InputBase
          fullWidth
          value={props.title}
          onChange={(e) => props.onTitle(e.target.value)}
          inputProps={{ "aria-label": "CV title", maxLength: 200 }}
          // 16px: anything smaller makes iOS zoom in when the field is focused.
          sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2, "& input": { p: 0 } }}
        />
        <Typography
          role="status"
          variant="caption"
          component="div"
          noWrap
          sx={{ fontWeight: 700, color: props.failed ? "error.main" : "success.dark" }}
        >
          {props.status}
        </Typography>
      </Box>
      <Button
        variant="contained"
        color="secondary"
        disabled={props.exporting}
        onClick={props.onExport}
        sx={{ flex: "none", px: 1.75 }}
      >
        Export PDF
      </Button>
      <IconButton
        aria-label="More"
        onClick={(e) => setMenu(e.currentTarget)}
        sx={{ width: 44, height: 44 }}
      >
        <MoreHoriz />
      </IconButton>
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={run(props.onTemplate)}>Template: {props.template}</MenuItem>
        <MenuItem onClick={run(props.onHistory)}>Version history</MenuItem>
        <ListSubheader sx={{ lineHeight: "32px" }}>Language</ListSubheader>
        {LANGUAGES.map((l) => (
          <MenuItem
            key={l.code}
            selected={l.code === props.language}
            onClick={run(() => props.onLanguage(l.code))}
          >
            {l.name}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}

/** One button of a bottom bar: an icon over a word. */
function Item(props: {
  label: string;
  word: string;
  icon: ReactNode;
  disabled?: boolean;
  color?: string;
  onClick: (button: HTMLElement) => void;
}) {
  return (
    <ButtonBase
      aria-label={props.label}
      disabled={props.disabled}
      onClick={(e) => props.onClick(e.currentTarget)}
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: 52,
        flexDirection: "column",
        gap: 0.25,
        borderRadius: "10px",
        color: props.color ?? "text.secondary",
        fontSize: 12,
        fontWeight: 700,
        fontFamily: "inherit",
        "&.Mui-disabled": { opacity: 0.35 },
      }}
    >
      {props.icon}
      {props.word}
    </ButtonBase>
  );
}

const bar = {
  flex: "none",
  display: "flex",
  alignItems: "center",
  px: 1,
  pt: 0.5,
  pb: "max(8px, env(safe-area-inset-bottom))",
  borderTop: 1,
  borderColor: "divider",
  bgcolor: "background.paper",
} as const;

/** The tools within reach of a thumb, while nothing on the page is picked. */
export function PhoneToolbar(props: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSections: () => void;
  onDesign: () => void;
  onPreview: () => void;
}) {
  return (
    <Box role="toolbar" aria-label="Editor tools" sx={bar}>
      <Item
        label="Undo"
        word="Undo"
        icon={<Undo />}
        disabled={!props.canUndo}
        onClick={props.onUndo}
      />
      <Item
        label="Redo"
        word="Redo"
        icon={<Redo />}
        disabled={!props.canRedo}
        onClick={props.onRedo}
      />
      <Item
        label="Sections"
        word="Sections"
        icon={<FormatListBulleted />}
        onClick={props.onSections}
      />
      <Item label="Design" word="Design" icon={<PaletteOutlined />} onClick={props.onDesign} />
      <Item
        label="Preview"
        word="Preview"
        icon={<VisibilityOutlined />}
        onClick={props.onPreview}
      />
    </Box>
  );
}

/** The bar for the picked section or entry. It takes the toolbar's place, above the keyboard. */
export function PhoneActions(props: {
  actions: Action[];
  ai?: AiAction;
  aiIcon: ReactNode;
  onAi: (button: HTMLElement) => void;
  onDone: () => void;
}) {
  return (
    <Box role="toolbar" aria-label="Actions" sx={bar}>
      {props.actions.map((a) => (
        <Item
          key={a.label}
          label={a.label}
          word={a.short}
          icon={a.icon}
          disabled={a.disabled}
          color={a.short === "Delete" || a.short === "Remove" ? "error.main" : undefined}
          onClick={a.run}
        />
      ))}
      {props.ai && (
        <Item
          label={props.ai.label}
          word={props.ai.short}
          icon={props.aiIcon}
          color="primary.dark"
          onClick={props.onAi}
        />
      )}
      <Button variant="contained" onClick={props.onDone} sx={{ ml: 0.5, minWidth: 0, px: 1.75 }}>
        Done
      </Button>
    </Box>
  );
}

/** The page as it is laid out on paper, shrunk to the phone's width. Pinch to read it closer. */
export function PhonePreview(props: { open: boolean; doc: CvDoc; onClose: () => void }) {
  return (
    <Dialog fullScreen open={props.open} onClose={props.onClose} aria-label="Preview">
      <PreviewPage doc={props.doc} onClose={props.onClose} />
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so the page is not rendered twice the rest of the time. */
function PreviewPage(props: { doc: CvDoc; onClose: () => void }) {
  const parts = useMemo(() => renderParts(props.doc, { shadow: true }), [props.doc]);
  return (
    <>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          p: 1,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Box sx={{ flex: 1, pl: 1 }}>
          <Typography sx={{ fontWeight: 800 }}>Preview</Typography>
          <Typography variant="caption" color="text.secondary">
            Export PDF splits it into pages.
          </Typography>
        </Box>
        <IconButton aria-label="Close" onClick={props.onClose} sx={{ width: 44, height: 44 }}>
          <CloseIcon />
        </IconButton>
      </Box>
      <Box sx={[{ flex: 1, overflow: "auto", p: 1.5 }, dotted]}>
        <PageCanvas parts={parts} size={props.doc.style.pageSize} />
      </Box>
    </>
  );
}
