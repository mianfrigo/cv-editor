import { getTemplate, renderCv, templates } from "@cv/render";
import { type CvDoc, diffPatch, type Section } from "@cv/schema";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import DownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import HistoryIcon from "@mui/icons-material/History";
import Redo from "@mui/icons-material/Redo";
import Undo from "@mui/icons-material/Undo";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { api, type Cv } from "../api.ts";
import { tokens } from "../theme.ts";
import { dotted, Loading, PageFrame, ToolButton, UserMenu, Window } from "../ui.tsx";
import { Inspector } from "./Inspector.tsx";
import { SectionRail } from "./SectionRail.tsx";
import { cvToText } from "./text.ts";
import type { EditSection, Of, State } from "./types.ts";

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
  const [templateMenu, setTemplateMenu] = useState<HTMLElement | null>(null);
  const versionsRef = useRef<HTMLDivElement>(null);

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

  const keys = [...new Set([...state.doc.layout.side, ...state.doc.layout.main])].filter(
    (k) => state.doc.sections[k],
  );
  const items = keys.map((key) => ({ key, section: state.doc.sections[key] as Section }));
  const selectedKey = selected && keys.includes(selected) ? selected : (keys[0] ?? "");
  const section = state.doc.sections[selectedKey];
  const template = getTemplate(state.doc.template);

  // The section being edited is outlined on the page.
  const preview = useMemo(
    () =>
      renderCv(state.doc, state.title).replace(
        "</head>",
        `<style>[data-s="${selectedKey}"]{outline:2px dashed #1b7cf5;outline-offset:8px;border-radius:2px}</style></head>`,
      ),
    [state, selectedKey],
  );

  const restore = async (versionId: string) => {
    const r = await api.restore(cv.id, versionId);
    saved.current = { title: r.title, doc: r.doc };
    past.current = [];
    future.current = [];
    commit(saved.current);
    rerender();
    qc.invalidateQueries({ queryKey: ["versions", cv.id] });
  };

  return (
    <Window sx={{ display: "grid", gridTemplateRows: { md: "68px 30px 1fr" } }}>
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Toolbar sx={{ gap: 1.25, minHeight: 68, flexWrap: "wrap" }}>
          <Tooltip title="All CVs">
            <ToolButton onClick={() => navigate("/")} aria-label="All CVs">
              <ArrowBack fontSize="small" />
            </ToolButton>
          </Tooltip>
          <TextField
            variant="standard"
            value={state.title}
            onChange={(e) => update((s) => ({ ...s, title: e.target.value }))}
            slotProps={{
              htmlInput: { "aria-label": "CV title", maxLength: 200 },
              input: { disableUnderline: true, sx: { fontWeight: 800, fontSize: 16 } },
            }}
            sx={{ width: { xs: 160, sm: 260 }, mx: 0.5 }}
          />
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
              onClick={() =>
                versionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              <HistoryIcon fontSize="small" />
            </ToolButton>
          </Tooltip>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<ArticleOutlined />}
            onClick={(e) => setTemplateMenu(e.currentTarget)}
            sx={{ borderColor: tokens.navy, borderWidth: 1.5, "&:hover": { borderWidth: 1.5 } }}
          >
            {template.name} template
          </Button>
          <Menu anchorEl={templateMenu} open={!!templateMenu} onClose={() => setTemplateMenu(null)}>
            {templates.map((t) => (
              <MenuItem
                key={t.id}
                selected={t.id === state.doc.template}
                onClick={() => {
                  edit((d) => {
                    d.template = t.id;
                  });
                  setTemplateMenu(null);
                }}
              >
                {t.name}
              </MenuItem>
            ))}
          </Menu>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<DownloadIcon />}
            component="a"
            href={api.pdfUrl(cv.id)}
          >
            Export PDF
          </Button>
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
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, width: 150 }} role="status">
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
            sx={{ fontWeight: 700, color: status === "error" ? "error.main" : "text.secondary" }}
          >
            {status === "error" ? "Not saved" : status === "saving" ? "Saving…" : "Saved"}
          </Typography>
        </Box>
        <Box
          aria-hidden
          sx={{
            flex: 1,
            height: "100%",
            display: { xs: "none", md: "block" },
            // A4 is 21 cm wide: a tick every cm (≈37.8 px), a long one every 5.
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
          gridTemplateColumns: { xs: "1fr", lg: "200px minmax(0,1fr) 344px" },
          minHeight: 0,
          overflow: { xs: "visible", lg: "hidden" },
        }}
      >
        <SectionRail items={items} selected={selectedKey} onSelect={setSelected} />
        <Box
          component="section"
          aria-label="Preview"
          sx={[
            { overflow: "auto", py: 3, px: { xs: 1.5, md: 3 }, minHeight: { xs: 480, lg: 0 } },
            dotted,
          ]}
        >
          <Box sx={{ maxWidth: 620, mx: "auto" }}>
            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>
              Page 1{" "}
              <Box component="span" sx={{ color: "text.secondary", fontWeight: 600 }}>
                · A4 · 21 × 29.7 cm
              </Box>
            </Typography>
            <PageFrame html={preview} title="CV preview" />
          </Box>
        </Box>
        <Inspector
          cvId={cv.id}
          state={state}
          selectedKey={selectedKey}
          section={section}
          editSection={editSection}
          setTemplate={(id) =>
            edit((d) => {
              d.template = id;
            })
          }
          setStyle={(k, v) =>
            edit((d) => {
              d.style[k] = v;
            })
          }
          context={() => cvToText(state.doc)}
          onRestore={restore}
          versionsRef={versionsRef}
        />
      </Box>
    </Window>
  );
}
