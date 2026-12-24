import type { RenderParts } from "@cv/render";
import type { PageSize } from "@cv/schema";
import { Box } from "@mui/material";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { pagePx } from "../ui.tsx";
import { canvasCss } from "./canvasCss.ts";
import { cleanText, type FieldRef } from "./fields.ts";
import { InlineRich } from "./InlineRich.tsx";

/** Web fonts must be declared in the main document: a shadow root ignores @font-face. */
function ensureFonts(href: string | null) {
  if (!href || document.head.querySelector(`link[data-cv-fonts="${CSS.escape(href)}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.cvFonts = href;
  document.head.append(link);
}

/** Puts the caret at the end of one field. */
function focusField(root: ShadowRoot, ref: FieldRef) {
  const sel = [`[data-s="${CSS.escape(ref.section)}"]`];
  if (ref.item) sel.push(`[data-item="${CSS.escape(ref.item)}"]`);
  sel.push(`[data-f="${CSS.escape(ref.field)}"]`);
  const el = root.querySelector<HTMLElement>(sel.join(" "));
  if (!el) return;
  el.focus();
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const s = window.getSelection();
  s?.removeAllRanges();
  s?.addRange(range);
}

/** Outlines one section; a redraw wipes the outline, so this runs after every write too. */
function mark(root: ShadowRoot | null | undefined, key: string | undefined) {
  if (!root) return;
  for (const el of root.querySelectorAll("[data-s].selected")) el.classList.remove("selected");
  if (key) root.querySelector(`[data-s="${CSS.escape(key)}"]`)?.classList.add("selected");
}

/** Where a typed-in element lives, read from the markers the edit markup puts on it. */
function refOf(el: Element): FieldRef | undefined {
  const field = el.getAttribute("data-f");
  const section = el.closest("[data-s]")?.getAttribute("data-s");
  if (!field || !section) return;
  const item = el.closest("[data-item]")?.getAttribute("data-item") ?? undefined;
  return { section, item, field };
}

/** Plain-text fields: everything marked `data-f` except rich blocks and the photo. */
const plain = (el: EventTarget | null): el is HTMLElement =>
  el instanceof HTMLElement &&
  el.hasAttribute("data-f") &&
  !el.hasAttribute("data-rich") &&
  el.dataset.f !== "photo";

function makeEditable(root: ShadowRoot) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-f]")) {
    if (el.hasAttribute("data-rich")) {
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "textbox");
      el.setAttribute("aria-multiline", "true");
      el.setAttribute("aria-label", el.dataset.ph ?? "Description");
      continue;
    }
    if (!plain(el)) continue;
    el.setAttribute("contenteditable", "plaintext-only");
    if (!/^H[1-6]$/.test(el.tagName)) {
      el.setAttribute("role", "textbox");
      el.setAttribute("aria-label", el.dataset.ph ?? el.dataset.f ?? "");
    }
  }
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
  /** A description was edited: its new html. */
  onRich?: (ref: FieldRef, html: string) => void;
  /** A plain field was typed in: its new text. */
  onField?: (ref: FieldRef, value: string) => void;
  /** Focus left a plain field. */
  onFieldBlur?: (ref: FieldRef) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Focus this field (caret at the end) after the next redraw. */
  focusRequest?: FieldRef;
}) {
  const { parts, selected, zoom, onFit } = props;
  // The handlers change every render; the listeners on the shadow root always call the latest.
  const handlers = useRef(props);
  handlers.current = props;
  // True from the first keystroke in a field until focus leaves it: the page already shows what was typed.
  const typing = useRef(false);
  const written = useRef<string | undefined>(undefined);
  // The description being edited in place: its place in the document and the block it takes over.
  const [rich, setRich] = useState<{ ref: FieldRef; host: HTMLElement; value: string }>();
  // Bumped when a description closes so the page is redrawn from the document.
  const [nonce, setNonce] = useState(0);
  // The field an undo/redo key was pressed in: the redraw takes focus away, so it is given back.
  const refocus = useRef<{ ref: FieldRef; at: number } | undefined>(undefined);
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
    const html = `<style>${parts.css}${canvasCss}</style>${parts.body}`;
    const key = `${nonce}${html}`;
    if (typing.current && root.firstChild) {
      // The field on screen is already up to date, and a rewrite would drop the caret.
      written.current = key;
      return;
    }
    if (key === written.current) return;
    written.current = key;
    const keep = el.offsetHeight;
    el.style.minHeight = `${keep}px`;
    root.innerHTML = html;
    el.style.minHeight = "";
    makeEditable(root);
    mark(root, selectedRef.current);
    ensureFonts(parts.fontsHref);
    const back = refocus.current;
    refocus.current = undefined;
    const want = back && Date.now() - back.at < 500 ? back.ref : handlers.current.focusRequest;
    if (want) focusField(root, want);
  }, [parts, nonce]);

  // Typing, pasting and keys on plain fields, handled once for the whole page.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      fn: (e: HTMLElementEventMap[K], t: HTMLElement, ref: FieldRef) => void,
    ) => {
      const l = (e: Event) => {
        const t = (e.target as Element | null)?.closest?.("[data-f]");
        const ref = t && plain(t) ? refOf(t) : undefined;
        if (t && ref) fn(e as HTMLElementEventMap[K], t as HTMLElement, ref);
      };
      root.addEventListener(type, l);
      return () => root.removeEventListener(type, l);
    };
    const open = (e: Event) => {
      const h = (e.target as Element | null)?.closest?.<HTMLElement>("[data-rich]");
      const ref = h ? refOf(h) : undefined;
      if (!h || !ref) return;
      typing.current = true;
      setRich((cur) => (cur?.host === h ? cur : { ref, host: h, value: h.innerHTML }));
    };
    root.addEventListener("focusin", open);
    root.addEventListener("click", open);
    const offs = [
      () => root.removeEventListener("focusin", open),
      () => root.removeEventListener("click", open),
      on("input", (_, t, ref) => {
        const value = cleanText(t.textContent ?? "");
        if (!value) t.replaceChildren();
        typing.current = true;
        handlers.current.onField?.(ref, value);
      }),
      on("keydown", (e, t, ref) => {
        const mod = e.ctrlKey || e.metaKey;
        const k = e.key.toLowerCase();
        if (mod && (k === "z" || k === "y")) {
          e.preventDefault();
          typing.current = false;
          refocus.current = { ref, at: Date.now() };
          if (k === "y" || e.shiftKey) handlers.current.onRedo?.();
          else handlers.current.onUndo?.();
        } else if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          t.blur();
        }
      }),
      on("paste", (e) => {
        e.preventDefault();
        const text = cleanText(e.clipboardData?.getData("text/plain") ?? "");
        if (text) document.execCommand("insertText", false, text);
      }),
      on("focusout", (_, __, ref) => {
        typing.current = false;
        handlers.current.onFieldBlur?.(ref);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, []);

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
      {rich && (
        <InlineRich
          host={rich.host}
          value={rich.value}
          label={rich.host.dataset.ph ?? "Description"}
          onChange={(html) => handlers.current.onRich?.(rich.ref, html)}
          onClose={() => {
            typing.current = false;
            setRich(undefined);
            setNonce((n) => n + 1);
          }}
        />
      )}
    </Box>
  );
}
