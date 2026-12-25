import { AppBar, Box, Toolbar, Typography } from "@mui/material";
import { Link } from "react-router";
import { UserMenu } from "../UserMenu/UserMenu.tsx";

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
