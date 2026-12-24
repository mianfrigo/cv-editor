import { PAGE_SIZES, type PageSize } from "@cv/schema";
import {
  AppBar,
  Avatar,
  Box,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Toolbar,
  Typography,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useMe } from "./api.ts";
import { supabase, useSession } from "./supabase.ts";
import { tokens } from "./theme.ts";

/** A paper size at 96 dpi. */
export function pagePx(size: PageSize = "a4") {
  const p = PAGE_SIZES[size];
  return { w: Math.round((p.w * 96) / 25.4), h: Math.round((p.h * 96) / 25.4) };
}

export const dotted = {
  bgcolor: "#f6f9ff",
  backgroundImage: `radial-gradient(${tokens.dot} 1.1px, transparent 1.2px)`,
  backgroundSize: "20px 20px",
};

/** The application window, full-bleed. */
export function Window({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Paper
      square
      elevation={0}
      sx={[
        {
          overflow: "hidden",
          height: { xs: "auto", md: "100vh" },
          minHeight: { xs: "100vh", md: 0 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Paper>
  );
}

export function Loading() {
  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  );
}

/** Square outlined icon button used in the top bar. */
export function ToolButton(props: React.ComponentProps<typeof IconButton>) {
  return (
    <IconButton
      {...props}
      sx={[
        {
          width: 38,
          height: 38,
          border: 1,
          borderColor: "divider",
          bgcolor: "#fff",
          "&:hover": { bgcolor: tokens.soft },
          "&.Mui-disabled": { opacity: 0.45 },
        },
        ...(Array.isArray(props.sx) ? props.sx : [props.sx]),
      ]}
    />
  );
}

/** The bar across the top of the screens outside the editor. */
export function TopBar() {
  return (
    <AppBar
      position="static"
      color="inherit"
      elevation={0}
      sx={{ borderBottom: 1, borderColor: "divider" }}
    >
      <Toolbar sx={{ minHeight: 68, gap: 1.5 }}>
        <Box sx={{ flex: 1 }}>
          <Typography
            component={Link}
            to="/"
            variant="subtitle1"
            sx={{ fontSize: 17, color: "inherit", textDecoration: "none" }}
          >
            CV Editor
          </Typography>
        </Box>
        <UserMenu />
      </Toolbar>
    </AppBar>
  );
}

/** Account avatar with its menu. */
export function UserMenu() {
  const navigate = useNavigate();
  const user = useSession()?.user;
  const me = useMe();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const name = me.data?.firstName || user?.user_metadata?.name || user?.email || "?";
  return (
    <>
      <IconButton aria-label="Account" onClick={(e) => setAnchor(e.currentTarget)} sx={{ p: 0.5 }}>
        <Avatar
          sx={{
            width: 34,
            height: 34,
            bgcolor: tokens.tint,
            color: "primary.dark",
            fontWeight: 800,
          }}
        >
          {name.slice(0, 1).toUpperCase()}
        </Avatar>
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem disabled sx={{ opacity: "1 !important" }}>
          <Typography variant="body2" color="text.secondary">
            {user?.email}
          </Typography>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            navigate("/settings");
          }}
        >
          Account settings
        </MenuItem>
        {me.data?.role === "admin" && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              navigate("/admin");
            }}
          >
            Users
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setAnchor(null);
            supabase.auth.signOut().then(() => navigate("/login"));
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
    </>
  );
}

/**
 * An A4 page shown at a width that fits its box. The same HTML becomes the PDF, so what is
 * shown here is what prints. `thumb` crops to one page and ignores the pointer.
 */
export function PageFrame(props: {
  html: string;
  title: string;
  thumb?: boolean;
  pad?: number;
  size?: PageSize;
  /** Show at this scale (1 = real size) instead of fitting the width. */
  zoom?: number;
  /** Told the fit-to-width scale whenever it changes and no zoom is set. */
  onFit?: (scale: number) => void;
}) {
  const { w: PW, h: PH } = pagePx(props.size);
  const box = useRef<HTMLDivElement>(null);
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

  const fit = width ? Math.min(1, (width - 2 * (props.pad ?? 0)) / PW) : 0.5;
  const scale = props.zoom ?? fit;
  const { zoom, onFit } = props;
  useEffect(() => {
    if (zoom === undefined && width) onFit?.(fit);
  }, [fit, width, zoom, onFit]);
  const h = props.thumb ? PH : height;
  return (
    <Box ref={box} sx={{ width: "100%" }}>
      <Box
        sx={{
          width: PW * scale,
          height: h * scale,
          mx: "auto",
          bgcolor: "#fff",
          overflow: "hidden",
          borderRadius: props.thumb ? 0 : "6px",
          boxShadow: props.thumb
            ? "none"
            : "0 1px 2px rgba(20,40,90,.08), 0 20px 40px -20px rgba(20,40,90,.3)",
        }}
      >
        <iframe
          title={props.title}
          // Same-origin lets us measure a multi-page document; no scripts can run in it.
          sandbox="allow-same-origin"
          srcDoc={props.html}
          tabIndex={props.thumb ? -1 : undefined}
          onLoad={(e) => {
            const doc = e.currentTarget.contentDocument;
            if (!doc) return;
            const measure = () => setHeight(Math.max(PH, doc.documentElement.scrollHeight));
            measure();
            // Web fonts arrive after load and can reflow the page: measure again, or the frame
            // ends up a few pixels short and shows scrollbars.
            doc.fonts.addEventListener("loadingdone", measure);
          }}
          style={{
            width: PW,
            height: h,
            border: 0,
            display: "block",
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            pointerEvents: props.thumb ? "none" : "auto",
          }}
        />
      </Box>
    </Box>
  );
}
