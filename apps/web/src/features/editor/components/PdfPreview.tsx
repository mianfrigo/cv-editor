import type { CvDoc } from "@cv/schema";
import CloseIcon from "@mui/icons-material/Close";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../services/api.ts";

/**
 * The real PDF, made by the same server code as Export PDF, from what is on screen right now
 * (unsaved edits included). Shown in the browser's own PDF viewer.
 */
export function PdfPreview(props: {
  open: boolean;
  id: string;
  title: string;
  doc: CvDoc;
  onClose: () => void;
}) {
  const { open, id, title, doc, onClose } = props;
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // Fetch once per opening (or retry): the dialog is modal, so the document cannot change under it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: title and doc are read at the moment of opening
  useEffect(() => {
    if (!open) return;
    let objectUrl: string | undefined;
    let cancelled = false;
    setUrl(undefined);
    setError(false);
    api
      .pdf(id, { title, doc })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, id, attempt]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", pr: 1.5 }}>
        <Box sx={{ flex: 1 }}>PDF preview</Box>
        <IconButton aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, height: "80vh", display: "flex", bgcolor: "#525659" }}>
        {url ? (
          <Box
            component="iframe"
            title="PDF preview"
            src={url}
            sx={{ border: 0, flex: 1, width: "100%" }}
          />
        ) : error ? (
          <Box sx={{ m: "auto", p: 3, maxWidth: 420 }}>
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={retry}>
                  Try again
                </Button>
              }
            >
              Could not make the PDF preview.
            </Alert>
          </Box>
        ) : (
          <Box sx={{ m: "auto", textAlign: "center", color: "#fff" }} role="status">
            <CircularProgress color="inherit" />
            <Typography sx={{ mt: 1.5, fontWeight: 700 }}>Making your PDF…</Typography>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
