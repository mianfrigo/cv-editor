import { webHref } from "@cv/render";
import { Box, Popover, Slider, TextField } from "@mui/material";

const anchorProps = (anchor: HTMLElement | null, onClose: () => void) => ({
  open: !!anchor,
  anchorEl: anchor,
  onClose,
  anchorOrigin: { vertical: "bottom", horizontal: "right" } as const,
  transformOrigin: { vertical: "top", horizontal: "right" } as const,
});

/** A small box under an entry's link button to type the organisation's website. */
export function LinkPopover(props: {
  anchor: HTMLElement | null;
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const bad = !!props.value && !webHref(props.value);
  return (
    <Popover {...anchorProps(props.anchor, props.onClose)}>
      <Box sx={{ p: 2, width: 300 }}>
        <TextField
          autoFocus
          fullWidth
          label="Organisation link"
          placeholder="example.com"
          value={props.value}
          error={bad}
          helperText={bad ? "Enter a web address, like example.com" : " "}
          onChange={(e) => props.onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && props.onClose()}
          slotProps={{ htmlInput: { maxLength: 300 } }}
        />
      </Box>
    </Popover>
  );
}

/** A small box under a skill's level button: 0 to 5. */
export function LevelPopover(props: {
  anchor: HTMLElement | null;
  value: number;
  onChange: (v: number) => void;
  onClose: () => void;
}) {
  return (
    <Popover
      {...anchorProps(props.anchor, props.onClose)}
      // The value bubble rises above the box, which would otherwise clip it.
      slotProps={{ paper: { sx: { overflow: "visible" } } }}
    >
      <Box sx={{ pt: 2, pb: 1, px: 3, width: 240 }}>
        <Slider
          aria-label="Skill level"
          value={props.value}
          min={0}
          max={5}
          step={1}
          marks
          valueLabelDisplay="auto"
          onChange={(_, v) => props.onChange(v as number)}
        />
      </Box>
    </Popover>
  );
}
