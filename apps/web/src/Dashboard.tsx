import { renderCv } from "@cv/render";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutline from "@mui/icons-material/DeleteOutlineOutlined";
import GridViewOutlined from "@mui/icons-material/GridViewOutlined";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Skeleton,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api, type Cv } from "./api.ts";
import { tokens } from "./theme.ts";
import { dotted, PageFrame, UserMenu, Window } from "./ui.tsx";

export function Dashboard() {
  // Fetch the editor in the background so opening a CV does not wait for it.
  useEffect(() => {
    void import("./editor/Editor.tsx");
  }, []);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Cv>();
  const cvs = useQuery({ queryKey: ["cvs"], queryFn: api.list });
  const create = useMutation({
    mutationFn: () => api.create("Untitled CV"),
    onSuccess: (cv) => navigate(`/cv/${cv.id}`),
  });
  const remove = useMutation({
    mutationFn: api.remove,
    onSuccess: () => {
      setToDelete(undefined);
      return qc.invalidateQueries({ queryKey: ["cvs"] });
    },
  });
  const shown = (cvs.data ?? []).filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Window sx={{ display: "grid", gridTemplateRows: "68px 1fr" }}>
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Toolbar sx={{ minHeight: 68, gap: 1.5 }}>
          <Typography variant="subtitle1" sx={{ flex: 1, fontSize: 17 }}>
            CV Editor
          </Typography>
          <UserMenu />
        </Toolbar>
      </AppBar>

      <Box
        sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "230px 1fr" }, minHeight: 0 }}
      >
        <Box
          component="nav"
          aria-label="Library"
          sx={{
            display: { xs: "none", md: "block" },
            p: 2,
            borderRight: 1,
            borderColor: "divider",
          }}
        >
          <List disablePadding>
            <ListItemButton
              selected
              sx={{
                borderRadius: 2.5,
                "&.Mui-selected": { bgcolor: tokens.tint, color: "primary.dark" },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
                <GridViewOutlined fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="All CVs"
                slotProps={{ primary: { sx: { fontWeight: 700 } } }}
              />
              <Typography variant="caption">{cvs.data?.length ?? ""}</Typography>
            </ListItemButton>
          </List>
        </Box>

        <Box component="main" sx={[{ p: { xs: 2, md: 4 }, overflow: "auto" }, dotted]}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3, flexWrap: "wrap" }}>
            <Typography variant="h1" sx={{ flex: 1, minWidth: 160 }}>
              All CVs
            </Typography>
            <TextField
              placeholder="Search CVs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ width: 260 }}
              slotProps={{
                htmlInput: { "aria-label": "Search CVs" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => create.mutate()}
              disabled={create.isPending}
            >
              New CV
            </Button>
          </Box>

          {cvs.error && <Alert severity="error">{cvs.error.message}</Alert>}
          {create.error && <Alert severity="error">Could not create a CV.</Alert>}

          <Box
            sx={{
              display: "grid",
              gap: 3,
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            }}
          >
            {cvs.isPending &&
              [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={340} />)}
            {cvs.data && (
              <Card
                variant="outlined"
                sx={{
                  borderStyle: "dashed",
                  borderWidth: 2,
                  bgcolor: "transparent",
                  minHeight: 340,
                }}
              >
                <CardActionArea
                  onClick={() => create.mutate()}
                  disabled={create.isPending}
                  sx={{
                    height: "100%",
                    display: "grid",
                    placeItems: "center",
                    color: "text.secondary",
                  }}
                >
                  <Box sx={{ textAlign: "center", fontWeight: 800 }}>
                    <AddIcon sx={{ fontSize: 30, display: "block", mx: "auto" }} />
                    Start a new CV
                  </Box>
                </CardActionArea>
              </Card>
            )}
            {shown.map((cv) => (
              <CvCard key={cv.id} cv={cv} onDelete={() => setToDelete(cv)} />
            ))}
          </Box>
          {cvs.data && shown.length === 0 && search && (
            <Typography color="text.secondary" sx={{ mt: 3 }}>
              No CV matches “{search}”.
            </Typography>
          )}
        </Box>
      </Box>

      <Dialog open={!!toDelete} onClose={() => setToDelete(undefined)}>
        <DialogTitle>Delete “{toDelete?.title}”?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This removes the CV and its version history. It cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button variant="outlined" onClick={() => setToDelete(undefined)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={remove.isPending}
            onClick={() => toDelete && remove.mutate(toDelete.id)}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Window>
  );
}

function CvCard({ cv, onDelete }: { cv: Cv; onDelete: () => void }) {
  const html = useMemo(() => renderCv(cv.doc, cv.title), [cv]);
  return (
    <Card
      variant="outlined"
      sx={{
        position: "relative",
        borderRadius: 3.5,
        boxShadow: "0 8px 20px -16px rgba(20,40,90,.4)",
      }}
    >
      <CardActionArea component={Link} to={`/cv/${cv.id}`} aria-label={`Open ${cv.title}`}>
        <Box sx={{ p: 1.5, pb: 0 }}>
          <Box
            sx={{
              height: 250,
              overflow: "hidden",
              borderRadius: 1.5,
              boxShadow: `0 0 0 1px ${tokens.line}`,
            }}
          >
            <PageFrame
              html={html}
              title={`${cv.title} preview`}
              size={cv.doc.style.pageSize}
              thumb
            />
          </Box>
        </Box>
        <CardContent sx={{ pt: 1.5 }}>
          <Typography noWrap sx={{ fontWeight: 800, pr: 4 }}>
            {cv.title}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", mt: 0.5 }}>
            <Chip
              size="small"
              label={cv.doc.template}
              sx={{
                height: 22,
                textTransform: "capitalize",
                bgcolor: tokens.tint,
                color: "primary.dark",
              }}
            />
            <Typography variant="caption" color="text.secondary">
              {new Date(cv.updatedAt).toLocaleDateString()}
            </Typography>
          </Box>
        </CardContent>
      </CardActionArea>
      <Tooltip title="Delete">
        <IconButton
          aria-label={`Delete ${cv.title}`}
          onClick={onDelete}
          size="small"
          sx={{ position: "absolute", right: 10, bottom: 12 }}
        >
          <DeleteOutline fontSize="small" />
        </IconButton>
      </Tooltip>
    </Card>
  );
}
