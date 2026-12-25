import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  InputAdornment,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate } from "react-router";
import { Loading } from "../../components/common/Loading/Loading.tsx";
import { TopBar } from "../../components/layout/TopBar/TopBar.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { InviteDialog } from "../../features/admin/components/InviteDialog.tsx";
import {
  type Action,
  actionsFor,
  type Filter,
  inFilter,
  isInvitation,
  problem,
} from "../../features/admin/utils/accounts.ts";
import { useMe } from "../../hooks/useMe.ts";
import { api } from "../../services/api.ts";
import { dotted, tokens } from "../../styles/theme.ts";
import type { Account } from "../../types/api.types.ts";

const nameOf = (u: Account) => `${u.firstName} ${u.lastName}`.trim() || u.email;
const day = (iso: string | null) =>
  iso &&
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const LABEL: Record<Action, string> = {
  "resend-invitation": "Resend",
  suspend: "Suspend",
  restore: "Restore",
  "reset-password": "Reset password",
  delete: "Delete",
};

const DONE: Record<Action, (u: Account) => string> = {
  "resend-invitation": (u) => `A new invitation was sent to ${u.email}.`,
  suspend: (u) => `${nameOf(u)} is suspended. Their CVs are kept.`,
  restore: (u) => `${nameOf(u)} can sign in again.`,
  "reset-password": (u) => `Password reset email sent to ${u.email}.`,
  delete: (u) => `${nameOf(u)} was deleted.`,
};

export function Admin() {
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.data?.role !== "admin") return <Navigate to="/" replace />;
  return <Users />;
}

function Users() {
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ["users"], queryFn: api.users });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [inviting, setInviting] = useState(false);
  const [ask, setAsk] = useState<{ user: Account; action: "suspend" | "delete" }>();
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState("");
  const act = useMutation({
    mutationFn: ({ user, action }: { user: Account; action: Action }) =>
      action === "delete" ? api.deleteUser(user.id) : api.userAction(user.id, action),
    onSuccess: (_, { user, action }) => setNotice(DONE[action](user)),
    // Also after a failure: a suspension that Supabase refused still stands in our database.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });

  const shown = (users.data ?? []).filter(
    (u) =>
      inFilter(u, filter) &&
      `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(search.toLowerCase()),
  );
  const error = act.error ?? users.error;
  const close = () => {
    setAsk(undefined);
    setTyped("");
  };

  return (
    <Window sx={{ display: "grid", gridTemplateRows: "68px 1fr" }}>
      <TopBar />

      <Box component="main" sx={[{ overflow: "auto" }, dotted]}>
        <Box sx={{ maxWidth: 1040, mx: "auto", px: { xs: 1.5, md: 3 }, py: { xs: 2.5, md: 4 } }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2, flexWrap: "wrap" }}>
            <Typography variant="h1" sx={{ flex: 1, minWidth: 120 }}>
              Users
            </Typography>
            <TextField
              type="search"
              placeholder="Search name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ width: 300, maxWidth: "100%" }}
              slotProps={{
                htmlInput: { "aria-label": "Search users" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button variant="contained" onClick={() => setInviting(true)}>
              Invite user
            </Button>
          </Box>
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="Filter by status"
            value={filter}
            onChange={(_, v) => v && setFilter(v)}
            sx={{ mb: 1.5, bgcolor: "#fff" }}
          >
            <ToggleButton value="all">All</ToggleButton>
            <ToggleButton value="active">Active</ToggleButton>
            <ToggleButton value="invited">Invited</ToggleButton>
            <ToggleButton value="suspended">Suspended</ToggleButton>
          </ToggleButtonGroup>
          {error && (
            <Alert
              severity="error"
              sx={{ mb: 1.5 }}
              // The row already reads suspended here, and offers only Restore.
              action={
                act.error &&
                act.variables?.action === "suspend" && (
                  <Button color="inherit" size="small" onClick={() => act.mutate(act.variables)}>
                    Try again
                  </Button>
                )
              }
            >
              {problem(error)}
            </Alert>
          )}
          {users.isPending && <Loading />}
          {users.data && (
            <Card variant="outlined" sx={{ borderRadius: "14px" }}>
              <Table
                sx={{
                  fontVariantNumeric: "tabular-nums",
                  "& tbody tr:last-child td": { border: 0 },
                  // On a phone each row stacks into a block.
                  "@media (max-width: 700px)": {
                    "&, & tbody, & tr, & td": { display: "block" },
                    "& thead": { display: "none" },
                    "& tr": { p: 1.5, borderBottom: 1, borderColor: "divider" },
                    "& tbody tr:last-child": { borderBottom: 0 },
                    "& td": { border: 0, p: 0.5, textAlign: "left" },
                  },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>User</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Joined</TableCell>
                    <TableCell align="right">CVs</TableCell>
                    <TableCell aria-label="Actions" />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shown.map((u) => (
                    <TableRow key={u.id} hover>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Avatar
                            sx={{
                              width: 34,
                              height: 34,
                              bgcolor: tokens.tint,
                              color: "primary.dark",
                              fontWeight: 800,
                            }}
                          >
                            {nameOf(u).slice(0, 1).toUpperCase()}
                          </Avatar>
                          <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                            <Typography sx={{ fontWeight: 700, fontSize: 14 }}>
                              {nameOf(u)}
                            </Typography>
                            {nameOf(u) !== u.email && (
                              <Typography variant="body2" color="text.secondary">
                                {u.email}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Status user={u} />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {isInvitation(u) ? `Invited ${day(u.invitedAt)}` : day(u.joinedAt)}
                      </TableCell>
                      <TableCell align="right">
                        {u.cvCount}
                        <Box
                          component="span"
                          sx={{
                            display: "none",
                            "@media (max-width: 700px)": { display: "inline" },
                          }}
                        >
                          {u.cvCount === 1 ? " CV" : " CVs"}
                        </Box>
                      </TableCell>
                      <TableCell>
                        {u.role === "admin" ? (
                          <Typography variant="body2" color="text.secondary" sx={actions}>
                            You
                          </Typography>
                        ) : (
                          <Box sx={actions}>
                            {actionsFor(u).map((action) => (
                              <Button
                                key={action}
                                size="small"
                                variant="outlined"
                                // The theme paints outlined buttons in ink.
                                {...(action === "delete" && {
                                  color: "error",
                                  sx: { color: "error.main" },
                                })}
                                disabled={act.isPending}
                                onClick={() =>
                                  action === "suspend" || action === "delete"
                                    ? setAsk({ user: u, action })
                                    : act.mutate({ user: u, action })
                                }
                              >
                                {LABEL[action]}
                              </Button>
                            ))}
                          </Box>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {shown.length === 0 && (
                <Typography color="text.secondary" sx={{ p: 5, textAlign: "center" }}>
                  No user matches.
                </Typography>
              )}
            </Card>
          )}
        </Box>
      </Box>

      <Dialog open={!!ask} onClose={close} fullWidth maxWidth="xs">
        {ask && (
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              act.mutate(ask);
              close();
            }}
          >
            <DialogTitle>
              {ask.action === "delete" ? "Delete" : "Suspend"} {nameOf(ask.user)}?
            </DialogTitle>
            <DialogContent>
              <DialogContentText>
                {ask.action === "delete"
                  ? "This removes the account, every CV and its history. It cannot be undone."
                  : "They cannot use the app until you restore them. Their CVs are kept."}
              </DialogContentText>
              {ask.action === "delete" && (
                <TextField
                  autoFocus
                  autoComplete="off"
                  label={`Type ${ask.user.email} to confirm`}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  sx={{ mt: 2 }}
                />
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={close}>Cancel</Button>
              <Button
                type="submit"
                variant="contained"
                color="error"
                disabled={ask.action === "delete" && typed.trim() !== ask.user.email}
              >
                {ask.action === "delete" ? "Delete account" : "Suspend account"}
              </Button>
            </DialogActions>
          </Box>
        )}
      </Dialog>
      {inviting && (
        <InviteDialog
          onClose={() => setInviting(false)}
          onSent={(email) => {
            setInviting(false);
            act.reset();
            setNotice(`Invitation sent to ${email}.`);
          }}
        />
      )}
      <Snackbar
        open={!!notice}
        autoHideDuration={4000}
        onClose={() => setNotice("")}
        message={notice}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Window>
  );
}

const actions = {
  display: "flex",
  gap: 0.75,
  justifyContent: "flex-end",
  flexWrap: "wrap",
  "@media (max-width: 700px)": { justifyContent: "flex-start" },
};

const CHIP: Record<Account["status"], [label: string, color: string, bg: string]> = {
  invited: ["Invited", "primary.dark", tokens.tint],
  expired: ["Expired", "#8a1c1c", "#fde8e8"],
  "setting-up": ["Setting up", "primary.dark", tokens.tint],
  active: ["Active", "#0b7a54", "#e3f5ee"],
  suspended: ["Suspended", "#8a5300", "#fdf1d8"],
};

function Status({ user }: { user: Account }) {
  const [label, color, bg] =
    user.role === "admin" ? ["Admin", "primary.dark", tokens.tint] : CHIP[user.status];
  return <Chip size="small" label={label} sx={{ color, bgcolor: bg }} />;
}
