import type { PostHog } from "posthog-js";

type FunnelEvent =
  | "sign_in_clicked"
  | "signed_in"
  | "onboarding_completed"
  | "guest_card_viewed"
  | "guest_end_shown"
  | "share_clicked"
  | "shared_link_opened";

// Imported on demand so the ~100 kB SDK stays out of every page's first load.
const loadPosthog = () => import("posthog-js").then((module) => module.default);
let initializing: Promise<PostHog | undefined> | undefined;

export function initAnalytics() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  initializing ??= loadPosthog()
    .then((posthog) => {
      posthog.init(key, {
        // First-party proxy in next.config.mjs, so ad blockers do not drop Visitors.
        api_host: "/ingest",
        ui_host: "https://us.posthog.com",
        defaults: "2026-08-30",
        person_profiles: "identified_only",
        disable_session_recording: true,
      });
      return posthog;
    })
    // Blocked or broken analytics must never reach reading or sign-in.
    .catch(() => undefined);
}

function whenReady(run: (posthog: PostHog) => void) {
  initAnalytics();
  // Without a key `initializing` stays unset, so the SDK is never imported.
  void initializing
    ?.then((posthog) => {
      if (posthog?.__loaded) run(posthog);
    })
    .catch(() => undefined);
}

export function track(event: FunnelEvent, properties: Record<string, unknown>) {
  whenReady((posthog) => posthog.capture(event, properties));
}

/** Merges the anonymous history into the shared `users.id`. */
export function identify(userId: string, newUser: boolean) {
  whenReady((posthog) => {
    if (posthog.get_distinct_id() === userId) return;
    posthog.identify(userId);
    posthog.capture("signed_in", { new_user: newUser });
  });
}

export function forgetUser() {
  whenReady((posthog) => posthog.reset());
}
