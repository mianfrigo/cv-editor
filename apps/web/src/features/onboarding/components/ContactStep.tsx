import type { ProfileSetup } from "@cv/schema";
import { Alert, Box, Button, Stack, TextField, Typography } from "@mui/material";
import type { FormEvent } from "react";
import { COUNTRIES } from "../../settings/utils/countries.ts";

export function ContactStep({
  details,
  set,
  busy,
  error,
  onBack,
  onSkip,
  onFinish,
}: {
  details: ProfileSetup;
  set: (change: Partial<ProfileSetup>) => void;
  busy: boolean;
  error: string | undefined;
  onBack: () => void;
  onSkip: () => void;
  onFinish: () => void;
}) {
  function submit(e: FormEvent) {
    e.preventDefault();
    onFinish();
  }

  const field = (name: "phone" | "country" | "state" | "city", label: string) => ({
    label,
    value: details[name],
    onChange: (e: { target: { value: string } }) => set({ [name]: e.target.value }),
  });
  const pair = { display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } };

  return (
    <Box component="form" onSubmit={submit}>
      <Typography variant="h1" component="h1">
        How can employers reach you?
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 3.5 }}>
        All optional. You can add these later in Account settings.
      </Typography>
      <Stack spacing={2}>
        <TextField
          {...field("phone", "Phone number")}
          autoFocus
          type="tel"
          autoComplete="tel"
          slotProps={{ htmlInput: { maxLength: 200 } }}
        />
        <TextField
          {...field("country", "Country")}
          select
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          <option value="">Not set</option>
          {COUNTRIES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </TextField>
        <Box sx={pair}>
          <TextField
            {...field("state", "State / province")}
            autoComplete="address-level1"
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            {...field("city", "City")}
            autoComplete="address-level2"
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
        </Box>
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mt: 3.5 }}>
        <Button variant="outlined" disabled={busy} onClick={onBack}>
          Back
        </Button>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button disabled={busy} onClick={onSkip}>
            Skip for now
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            Finish setup
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
