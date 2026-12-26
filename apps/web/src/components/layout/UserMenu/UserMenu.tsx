import { Avatar, IconButton, Menu, MenuItem, Typography } from "@mui/material";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useMe } from "../../../hooks/useMe.ts";
import { useSession } from "../../../hooks/useSession.ts";
import { signOutHere } from "../../../services/api.ts";
import { tokens } from "../../../styles/theme.ts";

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
          src={me.data?.photo ?? undefined}
          alt=""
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
            signOutHere().then(() => navigate("/login"));
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
    </>
  );
}
