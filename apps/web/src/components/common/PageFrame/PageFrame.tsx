import type { PageSize } from "@cv/schema";
import { Box } from "@mui/material";
import { useLayoutEffect, useRef, useState } from "react";
import { pagePx } from "../../../utils/pagePx.ts";

/**
 * The first page of a CV, shrunk to fit its box. The same HTML becomes the PDF, so what is shown
 * here is what prints. It ignores the pointer and runs no scripts.
 */
export function PageFrame(props: { html: string; title: string; size?: PageSize }) {
  const { w: PW, h: PH } = pagePx(props.size);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const scale = width ? Math.min(1, width / PW) : 0.5;
  return (
    <Box ref={box} sx={{ width: "100%" }}>
      <Box
        sx={{
          width: PW * scale,
          height: PH * scale,
          mx: "auto",
          bgcolor: "#fff",
          overflow: "hidden",
        }}
      >
        <iframe
          title={props.title}
          sandbox=""
          srcDoc={props.html}
          tabIndex={-1}
          style={{
            width: PW,
            height: PH,
            border: 0,
            display: "block",
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            pointerEvents: "none",
          }}
        />
      </Box>
    </Box>
  );
}
