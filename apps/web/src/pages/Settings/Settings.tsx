import { Alert, Avatar, Box, Button, Card, TextField, Typography } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ChangeEvent, type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Loading } from "../../components/common/Loading/Loading.tsx";
import { TopBar } from "../../components/layout/TopBar/TopBar.tsx";
import { Window } from "../../components/layout/Window/Window.tsx";
import { COUNTRIES } from "../../features/settings/utils/countries.ts";
import { edited, type Fields } from "../../features/settings/utils/settingsForm.ts";
import { useMe } from "../../hooks/useMe.ts";
import { api } from "../../services/api.ts";
import { supabase } from "../../services/supabase.ts";
import { dotted, tokens } from "../../styles/theme.ts";
import type { Me } from "../../types/api.types.ts";
import { photoFromFile } from "../../utils/photo.ts";

/**
 * An email change confirmed on another device is not in this browser's token yet. Renews it and
 * reloads the account before the form is filled.
 */
function useFreshAccount() {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void supabase.auth
      .refreshSession()
      .then(() => queryClient.invalidateQueries({ queryKey: ["me"] }))
      .finally(() => setReady(true));
  }, [queryClient]);
  return ready;
}

export function Settings() {
  const me = useMe();
  const ready = useFreshAccount();
  return (
    <Window sx={{ display: "grid", gridTemplateRows: "68px 1fr" }}>
      <TopBar />
      <Box component="main" sx={[{ overflow: "auto" }, dotted]}>
        <Box sx={{ maxWidth: 860, mx: "auto", px: { xs: 1.5, md: 3 }, py: { xs: 2.5, md: 4 } }}>
          <Typography variant="h1">Account settings</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75, mb: 2.5 }}>
            New CVs start with these details.
          </Typography>
          {(!ready || me.isPending) && <Loading />}
          {ready && me.data ? (
            <Details me={me.data} />
          ) : (
            me.isError && (
              <Alert severity="error">Could not load your account. Reload to try again.</Alert>
            )
          )}
          <Password />
        </Box>
      </Box>
    </Window>
  );
}

const card = { borderRadius: "14px" };
const pair = { display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 };
const footer = {
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  flexWrap: "wrap",
  gap: 1.5,
  px: { xs: 2, sm: 3 },
  py: 2,
};

/** A labelled band of the card: the label beside the fields, above them on a phone. */
function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "180px 1fr" },
        gap: { xs: 1.5, sm: 3 },
        p: { xs: 2, sm: 3 },
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Typography variant="h2" sx={{ fontSize: "1.1rem" }}>
        {title}
      </Typography>
      <Box sx={{ minWidth: 0 }}>{children}</Box>
    </Box>
  );
}

function Details({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  /** The values the form was filled with, or last saved. */
  const [saved, setSaved] = useState<Fields>(() => {
    const { role: _, setupPending: __, ...fields } = me;
    return fields;
  });
  const [form, setForm] = useState(saved);
  const [photoError, setPhotoError] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const { details, email } = edited(form, saved);
      if (Object.keys(details).length > 0) {
        queryClient.setQueryData(["me"], await api.updateMe(details));
        setSaved((s) => ({ ...s, ...details }));
        // The admin's list shows names.
        void queryClient.invalidateQueries({ queryKey: ["users"] });
      }
      if (!email) return "Changes saved.";
      const { error } = await supabase.auth.updateUser({ email });
      if (error) throw new Error(`Details saved, but not the new email: ${error.message}`);
      // Asked once: saving again must not send the emails again.
      setSaved((s) => ({ ...s, email }));
      return "Changes saved. Confirm the new email from your inbox; you may get a message at both addresses.";
    },
  });

  const set = (patch: Partial<typeof form>) => {
    save.reset();
    setForm((f) => ({ ...f, ...patch }));
  };
  const field = (name: Exclude<keyof typeof form, "photo">, label: string) => ({
    label,
    name,
    value: form[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set({ [name]: e.target.value }),
    slotProps: { htmlInput: { maxLength: 200 } },
  });

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    setPhotoError("");
    try {
      set({ photo: await photoFromFile(file) });
    } catch (error) {
      setPhotoError((error as Error).message);
    }
  }

  return (
    <Card
      variant="outlined"
      component="form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate();
      }}
      sx={card}
    >
      <Row title="Profile">
        <Box sx={pair}>
          {/* Required once there is one: older accounts may lack a name and must still save. */}
          <TextField
            {...field("firstName", "First name")}
            required={!!saved.firstName}
            autoComplete="given-name"
          />
          <TextField
            {...field("lastName", "Last name")}
            required={!!saved.lastName}
            autoComplete="family-name"
          />
        </Box>
        <TextField
          {...field("email", "Email")}
          type="email"
          required
          autoComplete="email"
          helperText="A new address applies after you confirm it from your inbox."
          sx={{ mt: 2 }}
        />
      </Row>
      <Row title="Photo">
        <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
          <Avatar
            variant="rounded"
            src={form.photo ?? undefined}
            alt="Your photo"
            sx={{ width: 76, height: 76, borderRadius: "14px", bgcolor: tokens.tint }}
          />
          <Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button component="label" size="small" variant="outlined">
                {form.photo ? "Upload new" : "Upload photo"}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  onChange={pick}
                />
              </Button>
              {form.photo && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  sx={{ color: "error.main" }}
                  onClick={() => set({ photo: null })}
                >
                  Remove
                </Button>
              )}
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              JPEG, PNG or WebP, up to 15 MB.
            </Typography>
          </Box>
        </Box>
        {photoError && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {photoError}
          </Alert>
        )}
      </Row>
      <Row title="Headline">
        <TextField {...field("headline", "Current title")} autoComplete="organization-title" />
      </Row>
      <Row title="Contact">
        <Box sx={pair}>
          <TextField {...field("phone", "Phone number")} type="tel" autoComplete="tel" />
          <TextField
            {...field("country", "Country")}
            select
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">Not set</option>
            {form.country && !COUNTRIES.includes(form.country) && <option>{form.country}</option>}
            {COUNTRIES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </TextField>
          <TextField {...field("state", "State / province")} autoComplete="address-level1" />
          <TextField {...field("city", "City")} autoComplete="address-level2" />
        </Box>
      </Row>
      <Box sx={footer}>
        {save.data && <Alert severity="success">{save.data}</Alert>}
        {save.error && <Alert severity="error">{save.error.message}</Alert>}
        <Button type="submit" variant="contained" disabled={save.isPending}>
          Save changes
        </Button>
      </Box>
    </Card>
  );
}

function Password() {
  const change = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const f = new FormData(form);
      const current = String(f.get("current"));
      const password = String(f.get("new"));
      if (password !== f.get("repeat")) throw new Error("The two new passwords do not match.");
      // The address as Supabase has it now, which this browser's session may not know yet.
      const account = await supabase.auth.getUser();
      if (account.error) throw new Error(account.error.message);
      // Supabase only checks the current password itself when the project asks it to.
      const signIn = await supabase.auth.signInWithPassword({
        email: account.data.user.email ?? "",
        password: current,
      });
      if (signIn.error) {
        const wrong = signIn.error.code === "invalid_credentials";
        throw new Error(wrong ? "Current password is wrong." : signIn.error.message);
      }
      const { error } = await supabase.auth.updateUser({ password, current_password: current });
      if (error) throw new Error(error.message);
      form.reset();
    },
  });
  const input = (name: string, label: string) => (
    <TextField
      name={name}
      label={label}
      type="password"
      required
      autoComplete={name === "current" ? "current-password" : "new-password"}
      slotProps={{ htmlInput: name === "current" ? {} : { minLength: 8 } }}
    />
  );

  return (
    <Card
      variant="outlined"
      component="form"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        change.mutate(e.currentTarget);
      }}
      sx={[card, { mt: 2.5 }]}
    >
      <Row title="Password">
        <Box sx={{ display: "grid", gap: 2 }}>
          {input("current", "Current password")}
          <Box sx={pair}>
            {input("new", "New password")}
            {input("repeat", "Repeat new password")}
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          At least 8 characters.
        </Typography>
      </Row>
      <Box sx={footer}>
        {change.isSuccess && <Alert severity="success">Password changed.</Alert>}
        {change.error && <Alert severity="error">{change.error.message}</Alert>}
        <Button type="submit" variant="outlined" disabled={change.isPending}>
          Change password
        </Button>
      </Box>
    </Card>
  );
}
