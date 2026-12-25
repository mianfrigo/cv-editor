import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../services/api.ts";
import { problem } from "../utils/accounts.ts";

/** Asks for an address and invites it. Mounted only while open, so each time starts empty. */
export function InviteDialog({
  onClose,
  onSent,
}: {
  onClose: () => void;
  onSent: (email: string) => void;
}) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const invite = useMutation({
    mutationFn: api.invite,
    onSuccess: (_, address) => onSent(address),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          invite.mutate(email.trim());
        }}
      >
        <DialogTitle>Invite user</DialogTitle>
        <DialogContent>
          <DialogContentText>
            They get an email with a link to set up their account. It works once and lasts 24 hours.
          </DialogContentText>
          <TextField
            autoFocus
            required
            type="email"
            label="Email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            sx={{ mt: 2 }}
          />
          {invite.error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {problem(invite.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={invite.isPending}>
            Send invitation
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
