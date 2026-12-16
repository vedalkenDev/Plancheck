"use client";

import { joinWaitlist, type JoinWaitlistState } from "@/app/waitlist/actions";
import { ArrowRight } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

const initial: JoinWaitlistState = { error: null, success: null };

type WaitlistFormProps = {
  email?: string;
};

export function WaitlistForm({ email = "" }: WaitlistFormProps) {
  const [state, action] = useActionState(joinWaitlist, initial);

  if (state.success) {
    return (
      <p role="status" className="mt-6 text-sm leading-relaxed text-muted-foreground">{state.success}</p>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="sr-only"
        defaultValue=""
      />
      <FormField
        id="waitlist-name"
        name="name"
        label="Name"
        autoComplete="name"
      />
      <FormField
        id="waitlist-email"
        name="email"
        label="Work email"
        placeholder="you@practice.co.za"
        type="email"
        defaultValue={email}
        autoComplete="email"
      />
      <FormField
        id="waitlist-position"
        name="position"
        label="Position"
        placeholder="Principal, technologist, intern"
        autoComplete="organization-title"
      />
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button
      className="h-11 w-full focus-visible:ring-ring md:h-9"
      size="lg"
      type="submit"
      disabled={pending}
    >
      {pending ? "Joining..." : "Join the waitlist"}
      <ArrowRight aria-hidden="true" />
    </Button>
  );
}
