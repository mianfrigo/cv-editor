import type { RenderParts } from "@cv/render";
import type { PageSize } from "@cv/schema";
import { Box } from "@mui/material";
import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useWidth } from "../../../hooks/useWidth.ts";
import { pagePx } from "../../../utils/pagePx.ts";
import { cleanText, type FieldRef } from "../utils/fields.ts";
import type { Target } from "./Controls.tsx";
import { canvasCss } from "./canvasCss.ts";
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

/** Outlines the entry being worked on. */
function markItem(
  root: ShadowRoot | null | undefined,
  key: string | undefined,
  item: string | undefined,
) {
  if (!root) return;
  for (const el of root.querySelectorAll("[data-item].active")) el.classList.remove("active");
  if (key && item)
    root
      .querySelector(`[data-s="${CSS.escape(key)}"] [data-item="${CSS.escape(item)}"]`)
      ?.classList.add("active");
}

/** Outlines one section with a class; a redraw wipes it, so this runs after every write too. */
function mark(root: ShadowRoot | null | undefined, cls: string, key: string | undefined) {
  if (!root) return;
  for (const el of root.querySelectorAll(`[data-s].${cls}`)) el.classList.remove(cls);
  if (key) root.querySelector(`[data-s="${CSS.escape(key)}"]`)?.classList.add(cls);
}

/** The elements that actually have a box: the element itself, or, for `display: contents`, its descendants. */
function boxes(el: Element): Element[] {
  if (getComputedStyle(el).display !== "contents") return [el];
  return [...el.children].flatMap(boxes);
}

/** Where an element is on screen. A section some templates lay out as `display: contents` has no box of its own, so its children's boxes are joined. */
function screenRect(el: Element): DOMRect | undefined {
  const rs = boxes(el)
    .map((b) => b.getBoundingClientRect())
    .filter((r) => r.width || r.height);
  if (!rs.length) return;
  const left = Math.min(...rs.map((r) => r.left));
  const top = Math.min(...rs.map((r) => r.top));
  const right = Math.max(...rs.map((r) => r.right));
  const bottom = Math.max(...rs.map((r) => r.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

/** A button on the page was pressed: add an entry or a website to a section, or choose the photo. */
export type PageAction = { type: "add-entry" | "add-link" | "photo"; section: string };

/** What the page lets its owner do from outside. */
export type CanvasHandle = { scrollTo: (section: string) => void };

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
  /** Phones: CSS that reflows the page to one column, shown at the box's own width and size. */
  reflow?: string;
  /** Id of the entry to outline, inside the `hover` section. */
  hoverItem?: string;
  /** Key of the section to outline. */
  selected?: string;
  /** The section the pointer is over, outlined lightly. */
  hover?: string;
  /** The pointer moved onto a section or entry (or a tap on touch), or left the page. */
  onHover?: (target: Target | undefined) => void;
  /** An add box or the photo was clicked. */
  onAction?: (action: PageAction) => void;
  /** A section was clicked or focused. */
  onSelect?: (section: string) => void;
  /** Drawn over the page; gets a function that finds a target's rectangle in the page's own coordinates. */
  overlay?: (rectOf: (t: Target) => DOMRect | undefined) => ReactNode;
  ref?: Ref<CanvasHandle>;
  /** A field was typed in: its new text, or new html for a description. */
  onField?: (ref: FieldRef, value: string) => void;
  /** Focus left a plain field. */
  onFieldBlur?: (ref: FieldRef) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Focus this field (caret at the end) after the next redraw. */
  focusRequest?: FieldRef;
}) {
  const { parts, selected, zoom, onFit, reflow } = props;
  // The handlers change every render; the listeners on the shadow root always call the latest.
  const handlers = useRef(props);
  handlers.current = props;
  // True from the first keystroke in a field until focus leaves it: the page already shows what was typed.
  const typing = useRef(false);
  const written = useRef<string | undefined>(undefined);
  // The description being edited in place: its place in the document and the block it takes over.
  const [rich, setRich] = useState<{
    id: number;
    ref: FieldRef;
    host: HTMLElement;
    value: string;
  }>();
  const richCount = useRef(0);
  // The description open right now, and the html each one last held, so a closed one can be put back
  // by itself: redrawing the whole page on close would drop the focus of whatever was clicked next.
  const activeRich = useRef<HTMLElement | undefined>(undefined);
  const richHtml = useRef(new WeakMap<HTMLElement, string>());
  const closed = useRef(new Set<HTMLElement>());
  const keepClosed = useRef(false);
  // The field an undo/redo key was pressed in: the redraw takes focus away, so it is given back.
  const refocus = useRef<{ ref: FieldRef; at: number } | undefined>(undefined);
  const { w: PW, h: PH } = pagePx(props.size);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const hoverRef = useRef(props.hover);
  hoverRef.current = props.hover;
  const lastHover = useRef<string | undefined>(undefined);
  const hoverItemRef = useRef(props.hoverItem);
  hoverItemRef.current = props.hoverItem;
  // The focus request already carried out, so a later redraw does not pull focus back to it.
  const focused = useRef<FieldRef | undefined>(undefined);
  // Bumped whenever the page may have moved, so the overlay is drawn again at the new place.
  const [, moved] = useReducer((n: number) => n + 1, 0);
  const sized = useRef<HTMLDivElement>(null);
  const [box, width] = useWidth();
  const host = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(PH);

  // The page is as tall as its content, which changes with text, fonts and template.
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setHeight(Math.max(PH, el.offsetHeight));
      moved();
    });
    ro.observe(el);
    // A zoom changes the size of this box without changing the page's own size.
    if (sized.current) ro.observe(sized.current);
    // Fonts arriving move text without any element changing size.
    document.fonts.addEventListener("loadingdone", moved);
    return () => {
      ro.disconnect();
      document.fonts.removeEventListener("loadingdone", moved);
    };
  }, [PH]);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const html = `<style>${parts.css}${canvasCss}${reflow ?? ""}</style>${parts.body}`;
    const key = html;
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
    mark(root, "selected", selectedRef.current);
    mark(root, "hover", hoverRef.current);
    markItem(root, hoverRef.current, hoverItemRef.current);
    moved();
    ensureFonts(parts.fontsHref);
    const back = refocus.current;
    refocus.current = undefined;
    const asked = handlers.current.focusRequest;
    const fresh = asked && asked !== focused.current ? asked : undefined;
    const want = back && Date.now() - back.at < 500 ? back.ref : fresh;
    if (want) focusField(root, want);
    if (fresh) focused.current = fresh;
  }, [parts, reflow]);

  // Puts a closed description back as plain markup, once the editor has left its block.
  useLayoutEffect(() => {
    for (const h of closed.current) {
      if (!h.isConnected) continue;
      h.innerHTML = richHtml.current.get(h) ?? "";
      h.toggleAttribute("data-blank", !h.textContent?.trim());
    }
    closed.current.clear();
  });

  // Typing, pasting and keys on plain fields, handled once for the whole page.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const listeners = new AbortController();
    const { signal } = listeners;
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      fn: (e: HTMLElementEventMap[K], t: HTMLElement, ref: FieldRef) => void,
    ) => {
      const l = (e: Event) => {
        const t = (e.target as Element | null)?.closest?.("[data-f]");
        const ref = t && plain(t) ? refOf(t) : undefined;
        if (t && ref) fn(e as HTMLElementEventMap[K], t as HTMLElement, ref);
      };
      root.addEventListener(type, l, { signal });
    };
    const open = (e: Event) => {
      const h = (e.target as Element | null)?.closest?.<HTMLElement>("[data-rich]");
      const ref = h ? refOf(h) : undefined;
      if (!h || !ref) return;
      if (keepClosed.current || activeRich.current === h) return;
      typing.current = true;
      activeRich.current = h;
      richHtml.current.set(h, h.innerHTML);
      setRich({ id: ++richCount.current, ref, host: h, value: h.innerHTML });
    };
    const at = (e: Event) => {
      const t = e.target as Element | null;
      const section = t?.closest?.("[data-s]")?.getAttribute("data-s");
      if (!section) return;
      const item = t?.closest?.("[data-item]")?.getAttribute("data-item") ?? undefined;
      const field = t?.closest?.('[data-f="photo"]') ? "photo" : undefined;
      return { section, item, field } satisfies Target;
    };
    const over = (e: Event) => {
      const target = at(e);
      if (!target) return;
      const k = `${target.section}/${target.item ?? ""}/${target.field ?? ""}`;
      if (k === lastHover.current) return;
      lastHover.current = k;
      handlers.current.onHover?.(target);
    };
    const pick = (e: Event) => {
      over(e);
      const target = at(e);
      if (!target) return;
      handlers.current.onSelect?.(target.section);
      if (e.type !== "click") return;
      const hit = (e.target as Element).closest?.<HTMLElement>("[data-action], [data-f=photo]");
      const type = hit?.dataset.action ?? (hit ? "photo" : undefined);
      if (type)
        handlers.current.onAction?.({ type: type as PageAction["type"], section: target.section });
    };
    // A finger moves to scroll, not to point; a tap arrives as a click.
    root.addEventListener(
      "pointermove",
      (e) => (e as PointerEvent).pointerType !== "touch" && over(e),
      { signal },
    );
    root.addEventListener("focusin", pick, { signal });
    root.addEventListener("click", pick, { signal });
    // A description that kept focus after Escape is opened again with Enter or Space.
    const reopen = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if ((e.key === "Enter" || e.key === " ") && (e.target as Element).matches?.("[data-rich]")) {
        e.preventDefault();
        open(e);
      }
    };
    root.addEventListener("focusin", open, { signal });
    root.addEventListener("click", open, { signal });
    root.addEventListener("keydown", reopen, { signal });
    on("input", (_, t, ref) => {
      const value = cleanText(t.textContent ?? "");
      if (!value) t.replaceChildren();
      typing.current = true;
      handlers.current.onField?.(ref, value);
    });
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
    });
    on("paste", (e) => {
      e.preventDefault();
      const text = cleanText(e.clipboardData?.getData("text/plain") ?? "");
      if (text) document.execCommand("insertText", false, text);
    });
    on("focusout", (_, __, ref) => {
      typing.current = false;
      handlers.current.onFieldBlur?.(ref);
    });
    return () => listeners.abort();
  }, []);

  useEffect(() => mark(host.current?.shadowRoot, "selected", selected), [selected]);
  useEffect(() => {
    // Nothing is pointed at any more, so the same target counts again.
    if (!props.hover) lastHover.current = undefined;
    mark(host.current?.shadowRoot, "hover", props.hover);
    markItem(host.current?.shadowRoot, props.hover, props.hoverItem);
  }, [props.hover, props.hoverItem]);

  useImperativeHandle(props.ref, () => ({
    scrollTo: (section) => {
      const el = host.current?.shadowRoot?.querySelector(`[data-s="${CSS.escape(section)}"]`);
      const first = el && boxes(el)[0];
      const block = handlers.current.reflow ? "start" : "nearest";
      first?.scrollIntoView({ block, behavior: "smooth" });
    },
  }));

  /** A description's editor goes away; the block itself is restored by the effect above. */
  const close = (h: HTMLElement) => {
    closed.current.add(h);
    if (activeRich.current === h) {
      activeRich.current = undefined;
      typing.current = false;
      setRich(undefined);
    } else moved();
  };
  /** Escape (0) or Tab (1, -1) in a description: leave it for its block or the next/previous field. */
  const leave = (h: HTMLElement, dir: -1 | 0 | 1) => {
    const root = host.current?.shadowRoot;
    if (!root) return false;
    const stops = [
      ...root.querySelectorAll<HTMLElement>(
        '[contenteditable="plaintext-only"], [data-rich], button.add-box',
      ),
    ];
    const target = dir === 0 ? h : stops[stops.indexOf(h) + dir];
    if (!target) return false;
    close(h);
    keepClosed.current = dir === 0;
    target.focus();
    keepClosed.current = false;
    return true;
  };

  const rectOf = (t: Target) => {
    const root = host.current?.shadowRoot;
    const frame = box.current;
    if (!root || !frame) return;
    let sel = `[data-s="${CSS.escape(t.section)}"]`;
    if (t.item) sel += ` [data-item="${CSS.escape(t.item)}"]`;
    if (t.field) sel += ` [data-f="${CSS.escape(t.field)}"]`;
    const found = root.querySelector(sel);
    const r = found && screenRect(found);
    if (!r) return;
    const o = frame.getBoundingClientRect();
    return new DOMRect(r.left - o.left, r.top - o.top, r.width, r.height);
  };

  const fit = width ? Math.min(1, width / PW) : 0.5;
  const scale = reflow ? 1 : (zoom ?? fit);
  useEffect(() => {
    if (!reflow && zoom === undefined && width) onFit?.(fit);
  }, [fit, width, zoom, onFit, reflow]);

  return (
    <Box
      ref={box}
      sx={{ width: "100%", position: "relative" }}
      onPointerLeave={(e) => {
        // A finger has no hover, so leaving does not mean it is done with the section.
        if (e.pointerType === "touch") return;
        lastHover.current = undefined;
        props.onHover?.(undefined);
      }}
    >
      <Box
        ref={sized}
        sx={{
          width: reflow ? "100%" : PW * scale,
          height: reflow ? "auto" : height * scale,
          mx: "auto",
          bgcolor: "#fff",
          overflow: "clip", // not "hidden": that would be a scroll container and swallow scrollIntoView
          borderRadius: reflow ? 0 : "6px",
          boxShadow: reflow
            ? "none"
            : "0 1px 2px rgba(20,40,90,.08), 0 20px 40px -20px rgba(20,40,90,.3)",
        }}
      >
        <div
          ref={host}
          role="document"
          aria-label="CV"
          style={
            reflow ? undefined : { width: PW, transform: `scale(${scale})`, transformOrigin: "0 0" }
          }
        />
      </Box>
      <Box sx={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {props.overlay?.(rectOf)}
      </Box>
      {rich && (
        <InlineRich
          key={rich.id}
          host={rich.host}
          value={rich.value}
          label={rich.host.dataset.ph ?? "Description"}
          onChange={(html) => {
            richHtml.current.set(rich.host, html);
            handlers.current.onField?.(rich.ref, html);
          }}
          onClose={() => close(rich.host)}
          onLeave={(dir) => leave(rich.host, dir)}
        />
      )}
    </Box>
  );
}
