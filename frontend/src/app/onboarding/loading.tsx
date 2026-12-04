import { PageShell } from "@/components/layout";
import OnboardingSkeleton from "@/components/onboarding/OnboardingSkeleton";

export default function OnboardingLoading() {
  return (
    <PageShell className="mx-auto max-w-[496px] px-5 py-10">
      <OnboardingSkeleton />
    </PageShell>
  );
}
