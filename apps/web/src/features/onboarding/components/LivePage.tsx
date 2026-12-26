import { renderParts } from "@cv/render";
import type { CvDoc } from "@cv/schema";
import { Box } from "@mui/material";
import { useLayoutEffect, useRef, useState } from "react";
import { tokens } from "../../../styles/theme.ts";
import { pagePx } from "../../../utils/pagePx.ts";

/** How the page sits: lying at an angle, seen whole, moved in on its heading, or set aside. */
export type View = "tilted" | "whole" | "top" | "faded";

const VIEWS = {
  tilted: { top: "14%", rotate: "-4deg", scale: "1", filter: "none" },
  whole: { top: "9%", rotate: "0deg", scale: "1", filter: "none" },
  top: { top: "14%", rotate: "0deg", scale: "1.38", filter: "none" },
  faded: { top: "14%", rotate: "-4deg", scale: "1", filter: "grayscale(1) opacity(.35)" },
};
const STILL = "@media (prefers-reduced-motion: reduce)";
const EASE = "1s cubic-bezier(.16,1,.3,1)";
// What the person types, lit for a moment where it lands.
const TYPED = "h1, .headline, .contact li";
const FLASH = `@keyframes flash{0%,35%{background:#ffffff38;box-shadow:0 0 0 6px #ffffff38}100%{background:#fff0;box-shadow:0 0 0 6px #fff0}}.flash{animation:flash 1.1s ease-out}${STILL}{.flash{animation:none}}`;

/**
 * A CV page that redraws as its details change. It is drawn in a shadow root rather than a frame,
 * so a keystroke does not reload it.
 */
export function LivePage({ doc, view }: { doc: CvDoc; view: View }) {
  const { w: PW, h: PH } = pagePx(doc.style.pageSize);
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const parts = renderParts(doc, { shadow: true });
  const html = `<style>${parts.css}${FLASH}</style>${parts.body}`;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    const before = [...root.querySelectorAll(TYPED)].map((e) => e.textContent);
    root.innerHTML = html;
    if (before.length === 0) return;
    root.querySelectorAll(TYPED).forEach((e, i) => {
      if (e.textContent !== before[i]) e.classList.add("flash");
    });
  }, [html]);

  return (
    // Decoration: nothing in it can be read out, clicked or tabbed to.
    <Box
      inert
      aria-hidden
      sx={{
        position: "relative",
        overflow: "hidden",
        backgroundColor: tokens.navy,
        backgroundImage:
          "radial-gradient(rgba(188,208,243,.22) 1.1px, transparent 1.2px), radial-gradient(90% 70% at 70% 20%, #1553bd 0%, #0a2f78 55%, #07215a 100%)",
        backgroundSize: "22px 22px, 100% 100%",
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: "50%",
          width: "min(68%, 600px)",
          translate: "-50% 0",
          transformOrigin: "50% 0",
          transition: `top ${EASE}, rotate ${EASE}, scale ${EASE}, filter .6s`,
          [STILL]: { transition: "none" },
          ...VIEWS[view],
        }}
      >
        <Box
          ref={box}
          sx={{
            position: "relative",
            aspectRatio: `${PW} / ${PH}`,
            overflow: "hidden",
            borderRadius: "6px",
            bgcolor: "#fff",
            boxShadow: "0 50px 90px -30px rgba(2,10,36,.8)",
            animation: `onboarding-lift 1.1s cubic-bezier(.16,1,.3,1) both`,
            "@keyframes onboarding-lift": { from: { translate: "0 40%", rotate: "6deg" } },
            [STILL]: { animation: "none" },
          }}
        >
          <div
            data-preview
            ref={host}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: PW,
              height: PH,
              overflow: "hidden",
              transform: `scale(${width / PW})`,
              transformOrigin: "0 0",
            }}
          />
        </Box>
      </Box>
      {view !== "faded" && (
        <Box
          sx={{
            position: "absolute",
            left: "50%",
            bottom: 24,
            translate: "-50% 0",
            whiteSpace: "nowrap",
            bgcolor: tokens.navy,
            color: "#fff",
            fontSize: 13,
            fontWeight: 700,
            borderRadius: 999,
            px: 2,
            py: 1,
            boxShadow: "0 12px 28px -12px rgba(2,10,36,.8)",
          }}
        >
          Example page. Your own experience comes later.
        </Box>
      )}
    </Box>
  );
}
