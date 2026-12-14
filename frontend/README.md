# Frontend

Next.js 14 and React 18. The landing page renders static sample stories and
`/read` server-renders the Guest deck from FastAPI's `/feed/guest`; `/stories`
redirects to it.

Use `make up` from the repository root for the full local stack. For a host-only
frontend, copy `.env.example` to `.env`, run `npm ci`, then `npm run dev`.
The API must be reachable at the configured URL. See [CONTRIBUTING.md](../CONTRIBUTING.md)
for host-only backend setup and required checks.

## Environment

[.env.example](.env.example) documents the available settings.

- `NEXT_PUBLIC_API_URL`: backend API base URL, including `/api/v1`. Docker supplies its service URL;
	browser requests use same-origin rewrites for non-localhost URLs.
- `NEXT_PUBLIC_SITE_URL`: canonical site origin. In production omit localhost values; the resolver can fall back to `VERCEL_URL`.
- `NEXT_PUBLIC_LOG_LEVEL`: frontend logging level.
- `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google sign-in.
- `SARANSH_INTERNAL_API_KEY`: server-only key for FastAPI's User endpoints; equals the backend value.

## Sign-in

[auth.ts](src/lib/auth.ts) runs Google sign-in through next-auth. On sign-in the
server syncs the User with FastAPI through [server-api.ts](src/lib/server-api.ts),
the only code that holds the internal key. The browser session carries the User's
id, name, email, image and onboarding state, never a token or key.

Sign-in returns to `/read`. `/onboarding` shows only the questions FastAPI lists
in `missing_fields` (a name or state the shared User row lacks, and Saransh's
topics once). The server action saves just those answers to FastAPI; [middleware.ts](src/middleware.ts) sends signed-in readers who have not
completed setup to `/onboarding`, while guests can read `/read` freely.

## Analytics

Set `NEXT_PUBLIC_POSTHOG_KEY` to enable PostHog; without it the SDK is never
loaded. Rebuild or redeploy after changing public environment values.

[analytics.ts](src/lib/analytics.ts) is the whole setup. It loads the SDK on
demand (outside the first-load bundle) and sends events through the first-party
`/ingest` proxy to PostHog Cloud US. Pageviews and clicks are captured
automatically and session replay is off. The sign-in funnel is `$pageview /` →
`sign_in_clicked` → `signed_in` → `onboarding_completed` → `$pageview /read`.
On sign-in the anonymous ID is merged into the User's id, so one person is one ID.
Guests also send `guest_card_viewed` and `guest_end_shown`, once per card and
end page; sharing sends `share_clicked` and `shared_link_opened`; installing
sends `install_clicked` (with its location) and `app_installed`. Reader cards
fire no events: `read_events` records them. [Round-1 metrics](../docs/round-1-metrics.md)
has the saved SQL and funnels for each success measure.
Never send names, emails or other personal data, and never use events to
personalize stories.

## Installable app (PWA)

[manifest.ts](src/app/manifest.ts) makes the site installable; the installed app
opens on `/read`. Its icons live in [public/icons](public/icons). The service
worker, [public/sw.js](public/sw.js), registers in production builds only and
caches nothing: it shows an offline page when a navigation cannot reach the network.

[pwa.ts](src/lib/pwa.ts) holds back the browser's own install banner, so
`InstallAppButton` asks instead: on the landing page's Start reading card, the
Guest's end card and the reader's "That's all for today" card. On iPhone and
iPad, which have no install prompt, it explains Share → Add to Home Screen. It
renders nothing once Saransh runs as the installed app.

## UI

Use the existing light/dark theme tokens and Sutra primitives where they fit.
Keep source links visible, keyboard controls usable and mobile layouts intact.
Shared components belong in [Sutra](https://github.com/imsks/sutra-ui), not a local copy.
The full contribution rules live in [CONTRIBUTING.md](../CONTRIBUTING.md).