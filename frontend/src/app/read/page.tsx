import type { Metadata } from "next";

import SignInButton from "@/components/auth/SignInButton";
import DeckError from "@/components/stories/DeckError";
import SwipeDeck from "@/components/stories/SwipeDeck";
import { buttonClass } from "@/components/ui";
import { GUEST_DECK_SIZE } from "@/constants/stories";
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
  const stories = await fetchGuestStories();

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
        ) : stories.length === 0 ? (
          <>
            {title}
            <p className="mt-4 font-sans text-[14px] text-muted">No stories yet. Check back soon.</p>
          </>
        ) : (
          <SwipeDeck stories={stories} title={title} total={GUEST_DECK_SIZE} />
        )}
      </main>
    </div>
  );
}
