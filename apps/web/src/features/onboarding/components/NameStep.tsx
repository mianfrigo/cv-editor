import type { ProfileSetup } from "@cv/schema";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { type FormEvent, useState } from "react";

export function NameStep({
  details,
  set,
  onDone,
}: {
  details: ProfileSetup;
  set: (change: Partial<ProfileSetup>) => void;
  onDone: () => void;
}) {
  const [tried, setTried] = useState(false);
  const noFirst = tried && !details.firstName.trim();
  const noLast = tried && !details.lastName.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (details.firstName.trim() && details.lastName.trim()) onDone();
  }

  const field = (name: "firstName" | "lastName" | "headline", label: string) => ({
    label,
    value: details[name],
    onChange: (e: { target: { value: string } }) => set({ [name]: e.target.value }),
    slotProps: { htmlInput: { maxLength: 200 } },
  });

  return (
    <Box component="form" noValidate onSubmit={submit}>
      <Typography variant="h1" component="h1">
        What’s your name?
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 3.5 }}>
        It goes at the top of every new CV.
      </Typography>
      <Stack spacing={2}>
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          <TextField
            {...field("firstName", "First name")}
            autoFocus
            required
            autoComplete="given-name"
            error={noFirst}
            helperText={noFirst ? "Enter your first name." : undefined}
          />
          <TextField
            {...field("lastName", "Last name")}
            required
            autoComplete="family-name"
            error={noLast}
            helperText={noLast ? "Enter your last name." : undefined}
          />
        </Box>
        <TextField
          {...field("headline", "Headline")}
          autoComplete="organization-title"
          helperText="Your current title, for example Product designer"
        />
      </Stack>
      {/* No way back: the password is already saved. */}
      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 3.5 }}>
        <Button type="submit" variant="contained">
          Continue
        </Button>
      </Box>
    </Box>
  );
}
