"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { PageShell } from "@/components/layout";
import { BusyButton, buttonClass } from "@/components/ui";

/** The setup failed to load: say so and offer Try again, never Next's crash page. */
export default function OnboardingError({ reset }: { reset: () => void }) {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  return (
    <PageShell className="mx-auto max-w-[496px] px-5 py-10">
      <div role="alert">
        <h1 className="mb-2 font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
          Couldn&apos;t load your setup
        </h1>
        <p className="mb-8 font-sans text-[14px] leading-[1.7] text-muted">
          Check your connection and try again.
        </p>
      </div>
      <BusyButton
        type="button"
        busy={retrying}
        className={buttonClass({ variant: "action", fullWidth: true })}
        onClick={() =>
          startRetry(() => {
            router.refresh();
            reset();
          })
        }
      >
        Try again
      </BusyButton>
    </PageShell>
  );
}
