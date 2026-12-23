import type { RenderParts } from "@cv/render";
import type { PageSize } from "@cv/schema";
import { Box } from "@mui/material";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { pagePx } from "../ui.tsx";
import { canvasCss } from "./canvasCss.ts";

/** Web fonts must be declared in the main document: a shadow root ignores @font-face. */
function ensureFonts(href: string | null) {
  if (!href || document.head.querySelector(`link[data-cv-fonts="${CSS.escape(href)}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.cvFonts = href;
  document.head.append(link);
}

/** Outlines one section; a redraw wipes the outline, so this runs after every write too. */
function mark(root: ShadowRoot | null | undefined, key: string | undefined) {
  if (!root) return;
  for (const el of root.querySelectorAll("[data-s].selected")) el.classList.remove("selected");
  if (key) root.querySelector(`[data-s="${CSS.escape(key)}"]`)?.classList.add("selected");
}

/**
 * The CV shown inside the editor: the same markup and CSS as the PDF, in a shadow root so the
 * template CSS cannot leak out, at a width that fits its box (or a chosen zoom).
 */
export function PageCanvas(props: {
  parts: RenderParts;
  size?: PageSize;
  /** Show at this scale (1 = real size) instead of fitting the width. */
  zoom?: number;
  /** Told the fit-to-width scale whenever it changes and no zoom is set. */
  onFit?: (scale: number) => void;
  /** Key of the section to outline. */
  selected?: string;
}) {
  const { parts, selected, zoom, onFit } = props;
  const { w: PW, h: PH } = pagePx(props.size);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(PH);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // The page is as tall as its content, which changes with text, fonts and template.
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(Math.max(PH, el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [PH]);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${parts.css}${canvasCss}</style>${parts.body}`;
    mark(root, selectedRef.current);
    ensureFonts(parts.fontsHref);
  }, [parts]);

  useEffect(() => mark(host.current?.shadowRoot, selected), [selected]);

  const fit = width ? Math.min(1, width / PW) : 0.5;
  const scale = zoom ?? fit;
  useEffect(() => {
    if (zoom === undefined && width) onFit?.(fit);
  }, [fit, width, zoom, onFit]);

  return (
    <Box ref={box} sx={{ width: "100%" }}>
      <Box
        sx={{
          width: PW * scale,
          height: height * scale,
          mx: "auto",
          bgcolor: "#fff",
          overflow: "hidden",
          borderRadius: "6px",
          boxShadow: "0 1px 2px rgba(20,40,90,.08), 0 20px 40px -20px rgba(20,40,90,.3)",
        }}
      >
        <div
          ref={host}
          role="document"
          aria-label="CV"
          style={{ width: PW, transform: `scale(${scale})`, transformOrigin: "0 0" }}
        />
      </Box>
    </Box>
  );
}
