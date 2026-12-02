import type { Metadata } from "next";
import { cookies } from "next/headers";

import SignInButton from "@/components/auth/SignInButton";
import DeckError from "@/components/stories/DeckError";
import GuestDeck from "@/components/stories/GuestDeck";
import { buttonClass } from "@/components/ui";
import { GUEST_DECK_SIZE } from "@/constants/stories";
import { GUEST_COOKIE, readGuestCookie } from "@/lib/guest";
import { fetchGuestStories } from "@/lib/stories";

export const metadata: Metadata = {
  title: "Today's edition",
  description: "Today's short, sourced news stories from India.",
};

/** Rendered per request: the feed covers the last 24 hours. */
export const dynamic = "force-dynamic";

const title = (
  <h1 className="font-sans text-[13px] font-semibold text-muted">Today&apos;s edition</h1>
);

/**
 * One phone-width screen with no site navbar or footer; below 704px tall the page
 * scrolls instead of the card shrinking.
 */
export default async function ReadPage() {
  const shown = readGuestCookie(cookies().get(GUEST_COOKIE)?.value);
  const stories = shown.length >= GUEST_DECK_SIZE ? [] : await fetchGuestStories(shown);

  return (
    <div className="mx-auto flex h-dvh min-h-[704px] w-full max-w-[430px] flex-col bg-paper">
      <header className="flex min-h-[60px] shrink-0 items-center justify-between gap-3 border-b-[1.5px] border-ink bg-paper px-4 py-2">
        <span className="font-serif text-[20px] font-semibold tracking-[-0.01em] text-ink">
          Saransh
        </span>
        <SignInButton
          location="header"
          className={buttonClass({ size: "compact" })}
          label="Sign in"
        />
      </header>

      <main className="flex min-h-0 flex-1 flex-col px-4 pt-4 compact:pt-3">
        {stories === null ? (
          <>
            {title}
            <DeckError />
          </>
        ) : (
          <GuestDeck stories={stories} shownCount={shown.length} />
        )}
      </main>
    </div>
  );
}
