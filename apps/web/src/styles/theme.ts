import { createTheme } from "@mui/material/styles";

/** Studio palette: pale blue-grey desk, white soft-rounded groups, one electric blue and a navy. */
export const tokens = {
  desk: "#e7edf7",
  soft: "#f5f8fd",
  line: "#e3e9f3",
  tint: "#e8f1fe",
  dot: "#cfd8ea",
  navy: "#0a2f78",
};

export const theme = createTheme({
  palette: {
    primary: { main: "#1b7cf5", dark: "#0e56c4" },
    secondary: { main: tokens.navy },
    success: { main: "#0f9d6b" },
    error: { main: "#c73a3a" },
    background: { default: tokens.desk, paper: "#ffffff" },
    text: { primary: "#1b2333", secondary: "#66718a" },
    divider: tokens.line,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Manrope Variable", "Segoe UI", system-ui, sans-serif',
    fontSize: 14,
    fontWeightMedium: 600,
    h1: { fontSize: "1.75rem", fontWeight: 800, letterSpacing: "-0.01em" },
    h2: { fontSize: "1.25rem", fontWeight: 800 },
    subtitle1: { fontWeight: 700 },
    subtitle2: { fontWeight: 800, fontSize: "0.9rem" },
    button: { textTransform: "none", fontWeight: 700 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        "::selection": { background: "#bcd8fb" },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 38, paddingInline: 18, borderRadius: 10 },
        sizeSmall: { minHeight: 32, paddingInline: 12 },
        outlined: { borderColor: tokens.line, color: "#1b2333" },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { borderRadius: 10 } },
    },
    MuiTextField: {
      defaultProps: { size: "small", fullWidth: true },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: "#fff",
          "& fieldset": { borderColor: tokens.line },
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { fontWeight: 700 } },
    },
    MuiPaper: {
      styleOverrides: { outlined: { borderColor: tokens.line } },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 700,
          borderColor: tokens.line,
          "&.Mui-selected": { backgroundColor: tokens.tint, color: "#0e56c4" },
          "&.Mui-selected:hover": { backgroundColor: tokens.tint },
        },
      },
    },
    MuiTooltip: { defaultProps: { arrow: true } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 10 } } },
  },
});

/** The dotted backdrop behind the screens. */
export const dotted = {
  bgcolor: "#f6f9ff",
  backgroundImage: `radial-gradient(${tokens.dot} 1.1px, transparent 1.2px)`,
  backgroundSize: "20px 20px",
};
