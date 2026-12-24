import { getTemplate, renderParts } from "@cv/render";
import { type CvDoc, diffPatch, LANGUAGES, PAGE_SIZES, type Section } from "@cv/schema";
import AddIcon from "@mui/icons-material/Add";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import DownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import HistoryIcon from "@mui/icons-material/History";
import MenuIcon from "@mui/icons-material/Menu";
import PaletteOutlined from "@mui/icons-material/PaletteOutlined";
import Redo from "@mui/icons-material/Redo";
import Undo from "@mui/icons-material/Undo";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Menu,
  MenuItem,
  Snackbar,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { api, type Cv } from "../api.ts";
import { tokens } from "../theme.ts";
import { dotted, Loading, pagePx, ToolButton, UserMenu, Window } from "../ui.tsx";
import { AddSectionMenu, type Preset } from "./AddSectionMenu.tsx";
import { AiPopover } from "./AiPopover.tsx";
import { Controls, type Target } from "./Controls.tsx";
import { type FieldRef, pruneLinks, readField, writeField } from "./fields.ts";
import { Inspector } from "./Inspector.tsx";
import { type CanvasHandle, type PageAction, PageCanvas } from "./PageCanvas.tsx";
import { LevelPopover, LinkPopover } from "./Popovers.tsx";
import { photoFromFile } from "./photo.ts";
import { SectionRail } from "./SectionRail.tsx";
import { StylePanel } from "./StylePanel.tsx";
import {
  addEntry,
  addLink,
  moveEntry,
  moveSection,
  removeEntry,
  setSkillLevel,
} from "./structure.ts";
import { cvToText } from "./text.ts";
import type { EditSection, Of, State } from "./types.ts";
import { VersionsPanel } from "./VersionsPanel.tsx";
import { stepZoom, ZoomBar } from "./ZoomBar.tsx";

// Dialogs load after the editor is on screen, so they stay out of the first download.
const PdfPreview = lazy(() => import("./PdfPreview.tsx").then((m) => ({ default: m.PdfPreview })));
const TemplatePicker = lazy(() =>
  import("./TemplatePicker.tsx").then((m) => ({ default: m.TemplatePicker })),
);

export function Editor() {
  const { id = "" } = useParams();
  const cv = useQuery({
    queryKey: ["cv", id],
    queryFn: () => api.get(id),
    staleTime: Number.POSITIVE_INFINITY,
  });
  if (cv.isPending) return <Loading />;
  if (cv.error)
    return (
      <Box sx={{ p: 4, maxWidth: 480, mx: "auto" }}>
        <Alert severity="error">{cv.error.message}</Alert>
      </Box>
    );
  return <LoadedEditor key={id} cv={cv.data} />;
}

/** "just now", "5 min ago", "3 h ago" or the date. */
function ago(t: number): string {
  const min = Math.floor((Date.now() - t) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  return new Date(t).toLocaleDateString();
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const newId = () => crypto.randomUUID().slice(0, 8);

const HISTORY_LIMIT = 100;
const COALESCE_MS = 800;

function LoadedEditor({ cv }: { cv: Cv }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [state, setStateRaw] = useState<State>({ title: cv.title, doc: cv.doc });
  const current = useRef(state);
  const saved = useRef(state);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [selected, setSelected] = useState<string>();
  // What the pointer is over on the page, and the page's handle for scrolling to a section.
  const [hover, setHover] = useState<Target>();
  const canvas = useRef<CanvasHandle>(null);
  const [addMenu, setAddMenu] = useState<HTMLElement | null>(null);
  // The field to put the cursor in after the next redraw (a new entry, a new website).
  const [focus, setFocus] = useState<FieldRef>();
  // The small box open under an entry's link or level button.
  const [pop, setPop] = useState<{
    kind: "link" | "level";
    section: string;
    item: string;
    anchor: HTMLElement;
  }>();
  const [ai, setAi] = useState<{
    kind: "entry" | "text" | "skills";
    section: string;
    item?: string;
    anchor: HTMLElement;
  }>();
  const photoInput = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  // undefined = fit the width; `fit` is that scale, as last measured.
  const [zoom, setZoom] = useState<number>();
  const [fit, setFit] = useState(0.78);
  const [navMenu, setNavMenu] = useState<HTMLElement | null>(null);
  // The one side panel that is open: the section form, the page style or the version history.
  const [panel, setPanel] = useState<"edit" | "style" | "history" | null>("edit");
  const togglePanel = (p: "edit" | "style" | "history") => setPanel((v) => (v === p ? null : p));
  const [savedAt, setSavedAt] = useState(() => Date.parse(cv.updatedAt) || Date.now());
  const versions = useQuery({ queryKey: ["versions", cv.id], queryFn: () => api.versions(cv.id) });
  // Keeps "edited 5 min ago" fresh.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);

  // Undo/redo. Edits made within a short burst of typing count as one step.
  const past = useRef<State[]>([]);
  const future = useRef<State[]>([]);
  const lastEdit = useRef(0);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  const commit = (next: State) => {
    current.current = next;
    setStateRaw(next);
  };
  const update = (fn: (s: State) => State) => {
    const now = Date.now();
    if (now - lastEdit.current > COALESCE_MS) {
      past.current.push(current.current);
      if (past.current.length > HISTORY_LIMIT) past.current.shift();
    }
    lastEdit.current = now;
    future.current = [];
    commit(fn(current.current));
    rerender();
  };
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(current.current);
    lastEdit.current = 0;
    commit(prev);
    rerender();
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(current.current);
    lastEdit.current = 0;
    commit(next);
    rerender();
  };

  // Autosave: one second after the last change, send only what changed.
  useEffect(() => {
    const patch = diffPatch(saved.current, state) as object;
    if (Object.keys(patch).length === 0) return;
    const timer = setTimeout(async () => {
      setStatus("saving");
      try {
        await api.patch(cv.id, patch);
        saved.current = state;
        setSavedAt(Date.now());
        setStatus("saved");
        qc.invalidateQueries({ queryKey: ["versions", cv.id] });
      } catch {
        setStatus("error");
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [state, cv.id, qc]);

  const edit = (fn: (d: CvDoc) => void) =>
    update((s) => {
      const doc = structuredClone(s.doc);
      fn(doc);
      return { ...s, doc };
    });
  const editSection: EditSection = (key, type, fn) =>
    edit((d) => {
      const s = d.sections[key];
      if (s?.type === type) fn(s as Of<typeof type>);
    });

  /** Where a new or copied section goes: after `after` in its column, else at the end of main (or side). */
  const place = (d: CvDoc, key: string, after?: string, side?: boolean) => {
    const col =
      [d.layout.main, d.layout.side].find((c) => after && c.includes(after)) ??
      (side ? d.layout.side : d.layout.main);
    col.splice(after ? col.indexOf(after) + 1 : col.length, 0, key);
  };
  const addSection = ({ type, label, side }: Preset) => {
    const key = `${type}-${newId()}`;
    edit((d) => {
      d.sections[key] = type === "text" ? { type, label, html: "" } : { type, label, items: [] };
      place(d, key, undefined, side);
    });
    pick(key);
  };
  /** Selects a section and brings it into view once the page has drawn it. */
  const pick = (key: string) => {
    setSelected(key);
    requestAnimationFrame(() => canvas.current?.scrollTo(key));
  };
  const moveSec = (key: string, dir: -1 | 1) =>
    edit((d) => {
      moveSection(d.layout, key, dir);
    });
  const duplicateSection = (from: string) => {
    const key = `copy-${newId()}`;
    edit((d) => {
      const src = d.sections[from];
      if (!src || src.type === "profile") return;
      const copy = structuredClone(src);
      copy.label = `${src.label} (copy)`;
      if (copy.type !== "text") for (const item of copy.items) item.id = newId();
      d.sections[key] = copy;
      place(d, key, from);
    });
    pick(key);
  };
  const profileKey = () =>
    Object.keys(current.current.doc.sections).find(
      (k) => current.current.doc.sections[k]?.type === "profile",
    );
  const act = ({ type, section: key }: PageAction) => {
    if (type === "photo") return photoInput.current?.click();
    if (type === "add-link") {
      let at = -1;
      edit((d) => {
        at = addLink(d, key);
      });
      if (at >= 0) setFocus({ section: key, field: `link:${at}` });
      return;
    }
    const kind = current.current.doc.sections[key]?.type;
    const item = newId();
    let added = false;
    edit((d) => {
      added = addEntry(d, key, item);
    });
    if (added) setFocus({ section: key, item, field: kind === "skills" ? "name" : "title" });
  };
  const setPhoto = (photo: string | undefined) => {
    const key = profileKey();
    if (!key) return;
    edit((d) => {
      const prof = d.sections[key];
      if (prof?.type !== "profile") return;
      if (photo) prof.photo = photo;
      else delete prof.photo;
    });
  };
  const pickedPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhoto(await photoFromFile(file));
    } catch (e) {
      setPhotoError((e as Error).message);
    }
  };
  const deleteSection = (key: string) => {
    const at = keys.indexOf(key);
    edit((d) => {
      delete d.sections[key];
      d.layout.main = d.layout.main.filter((k) => k !== key);
      d.layout.side = d.layout.side.filter((k) => k !== key);
    });
    setHover(undefined);
    if (key === selectedKey) setSelected(keys[at + 1] ?? keys[at - 1]);
  };

  const keys = [...new Set([...state.doc.layout.side, ...state.doc.layout.main])].filter(
    (k) => state.doc.sections[k],
  );
  const items = keys.map((key) => ({ key, section: state.doc.sections[key] as Section }));
  const selectedKey = selected && keys.includes(selected) ? selected : (keys[0] ?? "");
  const section = state.doc.sections[selectedKey];
  const template = getTemplate(state.doc.template);

  const parts = useMemo(() => renderParts(state.doc, { edit: true, shadow: true }), [state.doc]);

  const exportPdf = async () => {
    setExporting(true);
    try {
      const url = URL.createObjectURL(await api.pdf(cv.id));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${state.title.replace(/[^\w.-]+/g, "_") || "cv"}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setExportError((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const restore = async (versionId: string) => {
    const r = await api.restore(cv.id, versionId);
    saved.current = { title: r.title, doc: r.doc };
    past.current = [];
    future.current = [];
    commit(saved.current);
    rerender();
    qc.invalidateQueries({ queryKey: ["versions", cv.id] });
  };

  const paper = PAGE_SIZES[state.doc.style.pageSize ?? "a4"];
  const profile = Object.values(state.doc.sections).find((x) => x.type === "profile");
  const fullName = profile?.type === "profile" ? profile.fullName : "";
  const iconSx = (on: boolean) =>
    on
      ? {
          bgcolor: "primary.main",
          color: "#fff",
          borderColor: "primary.main",
          "&:hover": { bgcolor: "primary.dark" },
        }
      : {};

  return (
    <Window sx={{ display: "grid", gridTemplateRows: { md: "68px 30px 1fr" } }}>
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Toolbar sx={{ gap: 1.25, minHeight: 68, flexWrap: "wrap" }}>
          <Tooltip title="Menu">
            <ToolButton aria-label="Menu" onClick={(e) => setNavMenu(e.currentTarget)}>
              <MenuIcon fontSize="small" />
            </ToolButton>
          </Tooltip>
          <Menu anchorEl={navMenu} open={!!navMenu} onClose={() => setNavMenu(null)}>
            <MenuItem onClick={() => navigate("/")}>All CVs</MenuItem>
          </Menu>
          <Avatar
            sx={{
              width: 40,
              height: 40,
              bgcolor: tokens.tint,
              color: "primary.dark",
              fontWeight: 800,
              fontSize: 15,
            }}
          >
            {initials(fullName) || "CV"}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <TextField
              variant="standard"
              value={state.title}
              onChange={(e) => update((s) => ({ ...s, title: e.target.value }))}
              slotProps={{
                htmlInput: { "aria-label": "CV title", maxLength: 200 },
                input: {
                  disableUnderline: true,
                  sx: { fontWeight: 800, fontSize: 15, lineHeight: 1.2 },
                },
              }}
              sx={{ width: { xs: 150, sm: 220 } }}
            />
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              {fullName ? `${fullName} · ` : ""}edited {ago(savedAt)}
            </Typography>
          </Box>
          <Tooltip title={panel === "edit" ? "Hide edit panel" : "Show edit panel"}>
            <ToolButton
              aria-label="Edit panel"
              aria-pressed={panel === "edit"}
              onClick={() => togglePanel("edit")}
              sx={iconSx(panel === "edit")}
            >
              <DescriptionOutlined fontSize="small" />
            </ToolButton>
          </Tooltip>
          <Tooltip title="Undo">
            <span>
              <ToolButton aria-label="Undo" disabled={past.current.length === 0} onClick={undo}>
                <Undo fontSize="small" />
              </ToolButton>
            </span>
          </Tooltip>
          <Tooltip title="Redo">
            <span>
              <ToolButton aria-label="Redo" disabled={future.current.length === 0} onClick={redo}>
                <Redo fontSize="small" />
              </ToolButton>
            </span>
          </Tooltip>
          <Tooltip title="Version history">
            <ToolButton
              aria-label="Version history"
              aria-pressed={panel === "history"}
              onClick={() => togglePanel("history")}
              sx={iconSx(panel === "history")}
            >
              <HistoryIcon fontSize="small" />
            </ToolButton>
          </Tooltip>
          <Tooltip title="Page style">
            <ToolButton
              aria-label="Page style"
              aria-pressed={panel === "style"}
              onClick={() => togglePanel("style")}
              sx={iconSx(panel === "style")}
            >
              <PaletteOutlined fontSize="small" />
            </ToolButton>
          </Tooltip>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<ArticleOutlined />}
            onClick={() => setPickerOpen(true)}
            sx={{ borderColor: tokens.navy, borderWidth: 1.5, "&:hover": { borderWidth: 1.5 } }}
          >
            {template.name} template
          </Button>
          <Suspense fallback={null}>
            <TemplatePicker
              open={pickerOpen}
              doc={state.doc}
              onClose={() => setPickerOpen(false)}
              onPick={(id) => {
                edit((d) => {
                  d.template = id;
                });
                setPickerOpen(false);
              }}
            />
          </Suspense>
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<VisibilityOutlined />}
            onClick={() => setPreviewOpen(true)}
            sx={{ borderColor: tokens.navy, borderWidth: 1.5, "&:hover": { borderWidth: 1.5 } }}
          >
            Preview
          </Button>
          <Suspense fallback={null}>
            <PdfPreview
              open={previewOpen}
              id={cv.id}
              title={state.title}
              doc={state.doc}
              onClose={() => setPreviewOpen(false)}
            />
          </Suspense>
          <TextField
            select
            label="Language"
            value={state.doc.language ?? "en"}
            onChange={(e) =>
              edit((d) => {
                d.language = e.target.value as typeof d.language;
              })
            }
            sx={{ width: 150 }}
          >
            {LANGUAGES.map((l) => (
              <MenuItem key={l.code} value={l.code}>
                {l.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<DownloadIcon />}
            disabled={exporting}
            onClick={exportPdf}
          >
            Export PDF
          </Button>
          <Snackbar open={!!exportError} autoHideDuration={6000} onClose={() => setExportError("")}>
            <Alert severity="error" onClose={() => setExportError("")}>
              {exportError}
            </Alert>
          </Snackbar>
          <UserMenu />
        </Toolbar>
      </AppBar>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 3,
          pl: 2.25,
          borderBottom: 1,
          borderColor: "divider",
          minHeight: 30,
        }}
      >
        <Box
          sx={{ display: "flex", alignItems: "center", gap: 0.75, whiteSpace: "nowrap" }}
          role="status"
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              bgcolor:
                status === "error"
                  ? "error.main"
                  : status === "saving"
                    ? "warning.main"
                    : "success.main",
            }}
          />
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: status === "error" ? "error.main" : "success.main" }}
          >
            {status === "error" ? "Not saved" : status === "saving" ? "Saving…" : "Saved"}
            {versions.data ? ` · Rev ${versions.data.length}` : ""}
          </Typography>
        </Box>
        <Box
          aria-hidden
          sx={{
            flex: 1,
            height: "100%",
            display: { xs: "none", md: "block" },
            // A tick every cm (≈37.8 px), a long one every 5.
            backgroundImage: `repeating-linear-gradient(90deg, #b9c3d6 0 1px, transparent 1px 37.8px), repeating-linear-gradient(90deg, #d5dce9 0 1px, transparent 1px 7.56px)`,
            backgroundSize: "100% 9px, 100% 5px",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "0 100%",
          }}
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            lg: panel ? "200px minmax(0,1fr) 420px" : "200px minmax(0,1fr)",
          },
          minHeight: 0,
          overflow: { xs: "visible", lg: "hidden" },
        }}
      >
        <SectionRail
          items={items}
          selected={selectedKey}
          onSelect={(k) => {
            pick(k);
            setPanel("edit");
          }}
          onAdd={addSection}
        />
        <Box sx={{ position: "relative", minHeight: 0, display: "flex", flexDirection: "column" }}>
          <Box
            component="section"
            aria-label="Preview"
            sx={[
              {
                flex: 1,
                overflow: "auto",
                pt: 3,
                pb: 10,
                px: { xs: 1.5, md: 3 },
                minHeight: { xs: 480, lg: 0 },
                display: "flex",
                justifyContent: "safe center",
                alignItems: "flex-start",
              },
              dotted,
            ]}
          >
            <Box
              sx={
                zoom === undefined
                  ? { width: "100%", maxWidth: 620 }
                  : {
                      width: Math.max(340, pagePx(state.doc.style.pageSize).w * zoom),
                      flex: "none",
                    }
              }
            >
              <Box sx={{ display: "flex", alignItems: "center", mb: 1.25, minHeight: 36 }}>
                <Typography sx={{ fontWeight: 800, flex: 1 }}>
                  Page 1{" "}
                  <Box component="span" sx={{ color: "text.secondary", fontWeight: 600 }}>
                    · {paper.label} · {+(paper.w / 10).toFixed(1)} × {+(paper.h / 10).toFixed(1)} cm
                  </Box>
                </Typography>
              </Box>
              <PageCanvas
                parts={parts}
                size={state.doc.style.pageSize}
                zoom={zoom}
                onFit={setFit}
                ref={canvas}
                selected={selectedKey}
                hover={hover?.section}
                onHover={(t) => {
                  // The box under a button needs that button to stay on screen.
                  if (!pop && !ai) setHover(t);
                }}
                onAction={act}
                focusRequest={focus}
                onSelect={setSelected}
                overlay={(rectOf) => {
                  const col = [state.doc.layout.main, state.doc.layout.side].find((c) =>
                    c.includes(hover?.section ?? ""),
                  );
                  const at = col?.indexOf(hover?.section ?? "") ?? -1;
                  return (
                    <Controls
                      target={hover}
                      rectOf={rectOf}
                      section={hover && state.doc.sections[hover.section]}
                      isFirst={at <= 0}
                      isLast={!col || at === col.length - 1}
                      on={{
                        moveSection: moveSec,
                        duplicateSection,
                        deleteSection,
                        moveEntry: (k, item, dir) =>
                          edit((d) => {
                            moveEntry(d, k, item, dir);
                          }),
                        removeEntry: (k, item) => {
                          setHover({ section: k });
                          edit((d) => {
                            removeEntry(d, k, item);
                          });
                        },
                        openLink: (anchor, k, item) =>
                          setPop({ kind: "link", section: k, item, anchor }),
                        openLevel: (anchor, k, item) =>
                          setPop({ kind: "level", section: k, item, anchor }),
                        openAi: (anchor, kind, k, item) =>
                          setAi({ kind, section: k, item, anchor }),
                        pickPhoto: () => photoInput.current?.click(),
                        removePhoto: () => setPhoto(undefined),
                      }}
                    />
                  );
                }}
                onField={(ref, value) =>
                  edit((d) => {
                    writeField(d, ref, value);
                  })
                }
                onRich={(ref, html) =>
                  edit((d) => {
                    writeField(d, ref, html);
                  })
                }
                onFieldBlur={(ref) => {
                  // Links left empty are dropped once the user moves on, never while typing.
                  const s = current.current.doc.sections[ref.section];
                  if (
                    ref.field.startsWith("link:") &&
                    s?.type === "profile" &&
                    s.links.some((l) => !l)
                  )
                    edit((d) => pruneLinks(d, ref.section));
                }}
                onUndo={undo}
                onRedo={redo}
              />
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={(e) => setAddMenu(e.currentTarget)}
                sx={{
                  mt: 2,
                  width: "100%",
                  height: 44,
                  borderStyle: "dashed",
                  borderWidth: 1.5,
                  color: "text.secondary",
                  bgcolor: "transparent",
                  "&:hover": { borderWidth: 1.5, borderStyle: "dashed", bgcolor: tokens.soft },
                }}
              >
                Add section
              </Button>
              <input
                ref={photoInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(e) => {
                  void pickedPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <LinkPopover
                anchor={pop?.kind === "link" ? pop.anchor : null}
                value={
                  pop
                    ? (readField(state.doc, {
                        section: pop.section,
                        item: pop.item,
                        field: "orgUrl",
                      }) ?? "")
                    : ""
                }
                onChange={(v) =>
                  pop &&
                  edit((d) => {
                    writeField(d, { section: pop.section, item: pop.item, field: "orgUrl" }, v);
                  })
                }
                onClose={() => {
                  setPop(undefined);
                  setHover(undefined);
                }}
              />
              <LevelPopover
                anchor={pop?.kind === "level" ? pop.anchor : null}
                value={(() => {
                  const sec = pop && state.doc.sections[pop.section];
                  const it =
                    sec?.type === "skills" ? sec.items.find((i) => i.id === pop?.item) : undefined;
                  return it?.level ?? 0;
                })()}
                onChange={(v) =>
                  pop &&
                  edit((d) => {
                    setSkillLevel(d, pop.section, pop.item, v);
                  })
                }
                onClose={() => {
                  setPop(undefined);
                  setHover(undefined);
                }}
              />
              {ai && (
                <AiPopover
                  anchor={ai.anchor}
                  kind={ai.kind}
                  section={ai.section}
                  item={ai.item}
                  doc={state.doc}
                  language={state.doc.language ?? "en"}
                  edit={edit}
                  onClose={() => {
                    setAi(undefined);
                    setHover(undefined);
                  }}
                />
              )}
              <Snackbar
                open={!!photoError}
                autoHideDuration={6000}
                onClose={() => setPhotoError("")}
              >
                <Alert severity="error" onClose={() => setPhotoError("")}>
                  {photoError}
                </Alert>
              </Snackbar>
              <AddSectionMenu
                anchor={addMenu}
                onClose={() => setAddMenu(null)}
                onAdd={addSection}
              />
            </Box>
          </Box>
          <ZoomBar
            value={zoom ?? fit}
            fitted={zoom === undefined}
            onStep={(dir) => setZoom(stepZoom(zoom ?? fit, dir))}
            onFit={() => setZoom(undefined)}
          />
        </Box>
        {panel === "edit" && (
          <Inspector
            selectedKey={selectedKey}
            section={section}
            editSection={editSection}
            context={() => cvToText(state.doc)}
            language={state.doc.language ?? "en"}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "style" && (
          <StylePanel
            state={state}
            onChangeTemplate={() => setPickerOpen(true)}
            setStyle={(patch) =>
              edit((d) => {
                Object.assign(d.style, patch);
              })
            }
            resetStyle={() =>
              edit((d) => {
                d.style = {};
              })
            }
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "history" && (
          <VersionsPanel
            cvId={cv.id}
            savedAt={savedAt}
            onRestore={restore}
            onClose={() => setPanel(null)}
          />
        )}
      </Box>
    </Window>
  );
}
