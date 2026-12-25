import { IconButton } from "@mui/material";
import { tokens } from "../../../styles/theme.ts";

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
