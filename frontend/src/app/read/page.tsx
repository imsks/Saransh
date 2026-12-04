import type { Metadata } from "next";
import { cookies } from "next/headers";

import SignInButton from "@/components/auth/SignInButton";
import ClearGuestCookie from "@/components/stories/ClearGuestCookie";
import DeckEmpty from "@/components/stories/DeckEmpty";
import DeckError from "@/components/stories/DeckError";
import DeckScreen from "@/components/stories/DeckScreen";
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

/** Rendered per request: the feed follows newly ingested stories. */
export const dynamic = "force-dynamic";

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
      {!deck ? (
        <DeckError />
      ) : deck.status === "caught_up" && deck.readToday === 0 ? (
        <DeckEmpty />
      ) : (
        <ReaderDeck initial={deck} />
      )}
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
      {stories === null ? (
        <DeckError />
      ) : stories.length === 0 && shown.length === 0 ? (
        <DeckEmpty />
      ) : (
        <GuestDeck stories={stories} shownCount={shown.length} />
      )}
    </DeckScreen>
  );
}

export default async function ReadPage() {
  const reader = await getReader();
  return reader ? readerScreen(reader.id, reader.name ?? "") : guestScreen();
}
