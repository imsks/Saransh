import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { PageShell } from "@/components/layout";
import OnboardingForm from "@/components/onboarding/OnboardingForm";
import { authOptions } from "@/lib/auth";
import { ROUTES } from "@/lib/routes";
import { backend, type Me } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Set up your edition",
  robots: { index: false },
};

export default async function OnboardingPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.expired || !session.user.id) redirect(ROUTES.home);
  const me = await backend<Me>("/me", { userId: session.user.id });
  if (me.onboarded && session.user.onboarded) redirect(ROUTES.read);
  // Saved, but this browser's sign-in still says otherwise (its refresh failed): a
  // redirect would bounce straight back here, so the form only refreshes it and opens /read.
  const resuming = me.onboarded;

  return (
    <PageShell className="mx-auto max-w-[496px] px-5 py-10">
      <h1 className="mb-2 font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
        {resuming ? "Your edition is ready" : "Set up your edition"}
      </h1>
      <p className="mb-8 font-sans text-[14px] leading-[1.7] text-muted">
        {resuming ? "Your details are saved." : "A few details for your edition."}
      </p>
      <OnboardingForm missingFields={me.missing_fields} />
    </PageShell>
  );
}
