import { AppBar, Box, Toolbar } from "@mui/material";
import { Link } from "react-router";
import { Logo } from "../../common/Logo/Logo.tsx";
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
          <Link to="/" style={{ textDecoration: "none" }}>
            <Logo />
          </Link>
        </Box>
        <UserMenu />
      </Toolbar>
    </AppBar>
  );
}
