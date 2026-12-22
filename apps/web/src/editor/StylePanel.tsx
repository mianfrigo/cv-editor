import { FONTS, getTemplate, resolveStyle } from "@cv/render";
import { PAGE_SIZES, type PageSize, type StyleTokens } from "@cv/schema";
import {
  Box,
  Button,
  Divider,
  FormControlLabel,
  MenuItem,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { tokens } from "../theme.ts";
import { Panel } from "./Panel.tsx";
import type { State } from "./types.ts";

/** The font list, plus the current value when it is a custom stack the list doesn't know. */
function fontOptions(value: string) {
  return FONTS.some((f) => f.value === value)
    ? FONTS
    : [...FONTS, { label: (value.split(",")[0] ?? value).replaceAll("'", ""), value }];
}

/** A round colour swatch with a label; clicking opens the browser's colour picker. */
function ColorDot(props: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <Stack spacing={0.75} sx={{ alignItems: "center", width: 64 }}>
      <Box
        component="label"
        sx={{
          position: "relative",
          width: 32,
          height: 32,
          borderRadius: "50%",
          bgcolor: props.value,
          boxShadow: `0 0 0 1px ${tokens.line}`,
          cursor: "pointer",
          "&:focus-within": { outline: "2px solid #1b7cf5", outlineOffset: 2 },
        }}
      >
        <Box
          component="input"
          type="color"
          value={props.value}
          aria-label={`${props.label} colour`}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => props.onChange(e.target.value)}
          sx={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
        {props.label}
      </Typography>
    </Stack>
  );
}

export function StylePanel(props: {
  state: State;
  onChangeTemplate: () => void;
  setStyle: (patch: Partial<StyleTokens>) => void;
  resetStyle: () => void;
  onClose: () => void;
}) {
  const template = getTemplate(props.state.doc.template);
  const style = resolveStyle(props.state.doc);

  return (
    <Panel label="Page style" title="Page style" onClose={props.onClose}>
      <Box sx={{ px: 2.5, pt: 2 }}>
        <Stack
          direction="row"
          sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.75 }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Template
            </Typography>
            <Typography sx={{ fontWeight: 800 }}>{template.name}</Typography>
          </Box>
          <Button size="small" variant="outlined" onClick={props.onChangeTemplate}>
            Change
          </Button>
        </Stack>

        <Typography sx={{ fontWeight: 800, mb: 1 }}>Font</Typography>
        <Stack spacing={1.25} sx={{ mb: 1.75 }}>
          <TextField
            select
            label="Header"
            value={style.headerFont}
            onChange={(e) => props.setStyle({ headerFont: e.target.value })}
          >
            {fontOptions(style.headerFont).map((f) => (
              <MenuItem key={f.value} value={f.value} sx={{ fontFamily: f.value }}>
                {f.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Body"
            value={style.font}
            onChange={(e) => props.setStyle({ font: e.target.value })}
          >
            {fontOptions(style.font).map((f) => (
              <MenuItem key={f.value} value={f.value} sx={{ fontFamily: f.value }}>
                {f.label}
              </MenuItem>
            ))}
          </TextField>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Body font size
            </Typography>
            <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
              <Slider
                min={10}
                max={18}
                step={1}
                value={style.fontSize}
                aria-label="Body font size"
                onChange={(_, v) => props.setStyle({ fontSize: v as number })}
              />
              <Typography sx={{ fontWeight: 800, minWidth: 40, textAlign: "right" }}>
                {style.fontSize}px
              </Typography>
            </Stack>
          </Box>
        </Stack>

        <Divider />
        <TextField
          select
          label="Page size"
          value={style.pageSize}
          onChange={(e) => props.setStyle({ pageSize: e.target.value as PageSize })}
          sx={{ my: 1.5 }}
        >
          {Object.entries(PAGE_SIZES).map(([id, p]) => (
            <MenuItem key={id} value={id}>
              {p.label} · {+(p.w / 10).toFixed(1)} × {+(p.h / 10).toFixed(1)} cm
            </MenuItem>
          ))}
        </TextField>
        <Divider />
        <FormControlLabel
          labelPlacement="start"
          sx={{ display: "flex", justifyContent: "space-between", mx: 0, my: 0.75 }}
          label={<Typography sx={{ fontWeight: 800 }}>Page numbers</Typography>}
          control={
            <Switch
              checked={style.pageNumbers}
              onChange={(e) => props.setStyle({ pageNumbers: e.target.checked })}
            />
          }
        />
        <Divider />

        <Stack
          direction="row"
          sx={{ alignItems: "center", justifyContent: "space-between", mt: 1.5, mb: 1.25 }}
        >
          <Typography sx={{ fontWeight: 800 }}>Colors</Typography>
          <Button size="small" onClick={props.resetStyle}>
            Reset to template
          </Button>
        </Stack>
        <Stack direction="row" sx={{ justifyContent: "space-between" }}>
          <ColorDot
            label="Primary"
            value={style.accent}
            onChange={(accent) => props.setStyle({ accent })}
          />
          <ColorDot
            label="Secondary"
            value={style.secondary}
            onChange={(secondary) => props.setStyle({ secondary })}
          />
          <ColorDot label="Link" value={style.link} onChange={(link) => props.setStyle({ link })} />
          <ColorDot
            label="Background"
            value={style.background}
            onChange={(background) => props.setStyle({ background })}
          />
        </Stack>
      </Box>
    </Panel>
  );
}
