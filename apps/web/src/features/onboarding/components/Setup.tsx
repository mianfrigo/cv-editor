import type { ProfileSetup } from "@cv/schema";
import type { User } from "@supabase/supabase-js";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../services/api.ts";
import type { Me } from "../../../types/api.types.ts";
import { startStep } from "../utils/invite.ts";
import { ContactStep } from "./ContactStep.tsx";
import { NameStep } from "./NameStep.tsx";
import { PasswordStep } from "./PasswordStep.tsx";
import { Shell } from "./Shell.tsx";

/** The three steps. Name and contact are saved together at the end. */
export function Setup({ user, me }: { user: User; me: Me }) {
  const queryClient = useQueryClient();
  const email = user.email ?? "";
  const [step, setStep] = useState<1 | 2 | 3>(() => startStep(user.user_metadata));
  const [details, setDetails] = useState<ProfileSetup>(() => ({
    firstName: me.firstName,
    lastName: me.lastName,
    headline: me.headline,
    phone: me.phone,
    country: me.country,
    state: me.state,
    city: me.city,
  }));
  const set = (change: Partial<ProfileSetup>) => setDetails((d) => ({ ...d, ...change }));
  // The page leaves for the dashboard once the cache says setup is done.
  const finish = useMutation({
    mutationFn: api.setup,
    onSuccess: (saved) => queryClient.setQueryData(["me"], saved),
  });
  const name = `${details.firstName} ${details.lastName}`.trim();

  return (
    <Shell
      title="Set up your account"
      subtitle={email}
      current={step - 1}
      steps={[
        { label: "Password", note: step > 1 ? "Set" : undefined },
        {
          label: "Name and headline",
          note: step > 2 ? [name, details.headline.trim()].filter(Boolean).join(", ") : undefined,
        },
        { label: "Contact info", note: "Optional" },
      ]}
    >
      {step === 1 && <PasswordStep email={email} onDone={() => setStep(2)} />}
      {step === 2 && <NameStep details={details} set={set} onDone={() => setStep(3)} />}
      {step === 3 && (
        <ContactStep
          details={details}
          set={set}
          busy={finish.isPending}
          error={finish.error ? "Your details could not be saved. Try again." : undefined}
          onBack={() => setStep(2)}
          onSkip={() => finish.mutate({ ...details, phone: "", country: "", state: "", city: "" })}
          onFinish={() => finish.mutate(details)}
        />
      )}
    </Shell>
  );
}
