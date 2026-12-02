import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import SignInButton from "@/components/auth/SignInButton";
import ClearGuestCookie from "@/components/stories/ClearGuestCookie";
import DeckError from "@/components/stories/DeckError";
import DeckTitle from "@/components/stories/DeckTitle";
import GuestDeck from "@/components/stories/GuestDeck";
import ReaderAvatar from "@/components/stories/ReaderAvatar";
import ReaderDeck from "@/components/stories/ReaderDeck";
import { buttonClass } from "@/components/ui";
import { GUEST_DECK_SIZE } from "@/constants/stories";
import { toDeck, type ApiDeck } from "@/lib/deck";
import { GUEST_COOKIE, readGuestCookie } from "@/lib/guest";
import { logger } from "@/lib/logger";
import { getReader } from "@/lib/reader";
import { backend, type Me } from "@/lib/server-api";
import { fetchGuestStories } from "@/lib/stories";

export const metadata: Metadata = {
  title: "Today's edition",
  description: "Today's short, sourced news stories from India.",
};

/** Rendered per request: the feed covers the last 24 hours. */
export const dynamic = "force-dynamic";

const deckError = (
  <>
    <DeckTitle />
    <DeckError />
  </>
);

/**
 * One phone-width screen with no site navbar or footer; below 704px tall the page
 * scrolls instead of the card shrinking.
 */
function DeckScreen({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex h-dvh min-h-[704px] w-full max-w-[430px] flex-col bg-paper">
      <header className="flex min-h-[60px] shrink-0 items-center justify-between gap-3 border-b-[1.5px] border-ink bg-paper px-4 py-2">
        <span className="font-serif text-[20px] font-semibold tracking-[-0.01em] text-ink">
          Saransh
        </span>
        {action}
      </header>

      <main className="flex min-h-0 flex-1 flex-col px-4 pt-4 compact:pt-3">{children}</main>
    </div>
  );
}

/** `null` when it can't be loaded, so the page shows the deck error. */
async function fetchReaderDeck(userId: string) {
  try {
    return toDeck(await backend<ApiDeck>("/me/deck", { userId }));
  } catch (err) {
    logger.error({ err }, "deck.fetch_failed");
    return null;
  }
}

/** The header's initial can fall back to the Google name; it never blocks the deck. */
async function fetchName(userId: string) {
  try {
    return (await backend<Me>("/me", { userId })).name;
  } catch (err) {
    logger.warn({ err }, "deck.name_failed");
    return null;
  }
}

/**
 * Records today's Guest cards for the User, so the deck continues after them.
 * `true` when the cookie can go: the ids are recorded, or none are from today.
 * A failure keeps the cookie for the next `/read` and never blocks the deck.
 */
async function carryOverGuest(userId: string) {
  const cookie = cookies().get(GUEST_COOKIE)?.value;
  if (!cookie) return false;
  const ids = readGuestCookie(cookie);
  if (ids.length === 0) return true;
  try {
    await backend("/me/read", {
      method: "POST",
      userId,
      body: JSON.stringify({ story_ids: ids }),
    });
    return true;
  } catch (err) {
    logger.warn({ err }, "deck.guest_carry_over_failed");
    return false;
  }
}

async function readerScreen(userId: string, sessionName: string) {
  // The name never fails, so it loads while the Guest cards are recorded.
  const pendingName = fetchName(userId);
  // Recorded first, or the deck would offer the Guest cards again.
  const carriedOver = await carryOverGuest(userId);
  const [deck, name] = await Promise.all([fetchReaderDeck(userId), pendingName]);

  return (
    <DeckScreen action={<ReaderAvatar name={name ?? sessionName} />}>
      {carriedOver && <ClearGuestCookie />}
      {deck ? <ReaderDeck initial={deck} /> : deckError}
    </DeckScreen>
  );
}

async function guestScreen() {
  const shown = readGuestCookie(cookies().get(GUEST_COOKIE)?.value);
  const stories = shown.length >= GUEST_DECK_SIZE ? [] : await fetchGuestStories(shown);

  return (
    <DeckScreen
      action={
        <SignInButton
          location="header"
          className={buttonClass({ size: "compact" })}
          label="Sign in"
        />
      }
    >
      {stories === null ? deckError : <GuestDeck stories={stories} shownCount={shown.length} />}
    </DeckScreen>
  );
}

export default async function ReadPage() {
  const reader = await getReader();
  return reader ? readerScreen(reader.id, reader.name ?? "") : guestScreen();
}
