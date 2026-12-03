"use client";

import { useCallback, useRef, useState } from "react";

import type { Story } from "@/constants/stories";
import { DECK_API, MAX_READ_BATCH, toDeck, type ApiDeck, type ReaderDeckState } from "@/lib/deck";

import DeckTitle from "./DeckTitle";
import DeckErrorCard from "./DeckErrorCard";
import EndCard, { EndCardBadge } from "./EndCard";
import SwipeDeck from "./SwipeDeck";

const caughtUpCard = (
  <EndCard
    icon={
      <EndCardBadge>
        <path d="M20 6 9 17l-5-5" />
      </EndCardBadge>
    }
    headline="You're all caught up"
    body="No more stories right now. New ones arrive through the day."
  />
);

/**
 * What the deck holds after a reload: the same Edition grows, so Back still reaches
 * its earlier cards; a new Edition replaces it. `null` when the reload brought
 * nothing new, which happens while shown cards are still unrecorded.
 */
function merge(
  held: ReaderDeckState,
  next: ReaderDeckState,
  seen: ReadonlySet<string>,
): ReaderDeckState | null {
  const stories = next.stories.filter((story) => !seen.has(story.id!));
  if (!next.caughtUp && stories.length === 0) return null;
  if (next.edition === held.edition) {
    return { ...held, caughtUp: next.caughtUp, stories: [...held.stories, ...stories] };
  }
  return { ...next, stories };
}

/** A signed-in reader's current Edition. */
export default function ReaderDeck({ initial }: { initial: ReaderDeckState }) {
  const [deck, setDeck] = useState(initial);
  /** The last reload failed: the error card stands in for the next story. */
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const seen = useRef(new Set<string>());
  const unsent = useRef(new Set<string>());
  const sending = useRef(Promise.resolve());
  const loading = useRef(false);

  /** One call at a time; whatever failed goes again with the next. */
  const send = useCallback(() => {
    sending.current = sending.current.then(async () => {
      const ids = Array.from(unsent.current).slice(0, MAX_READ_BATCH);
      if (ids.length === 0) return;
      try {
        const response = await fetch(DECK_API.read, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ story_ids: ids }),
          // Finishes even if the reader leaves the page.
          keepalive: true,
        });
        if (response.ok) ids.forEach((id) => unsent.current.delete(id));
      } catch {
        // Offline: the ids stay queued.
      }
    });
    return sending.current;
  }, []);

  const onStoryShown = useCallback(
    (story: Story) => {
      if (!story.id || seen.current.has(story.id)) return;
      seen.current.add(story.id);
      unsent.current.add(story.id);
      void send();
    },
    [send],
  );

  const loadMore = async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      // Record first, or the reload would offer the same cards again.
      await send();
      const response = await fetch(DECK_API.deck, { cache: "no-store" });
      if (!response.ok) throw new Error(`deck ${response.status}`);
      const next = toDeck((await response.json()) as ApiDeck);
      setDeck((held) => merge(held, next, seen.current) ?? held);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      loading.current = false;
    }
  };

  const retry = async () => {
    setRetrying(true);
    await loadMore();
    setRetrying(false);
  };

  return (
    <SwipeDeck
      // A new Edition starts at its first card, with nothing behind it.
      key={deck.edition}
      stories={deck.stories}
      title={<DeckTitle />}
      total={deck.editionSize}
      initialCount={deck.position - 1}
      endCard={
        failed ? (
          <DeckErrorCard busy={retrying} onRetry={retry} />
        ) : deck.caughtUp ? (
          caughtUpCard
        ) : undefined
      }
      endNav={failed ? "disabled" : "hidden"}
      onStoryShown={onStoryShown}
      onPastEnd={deck.caughtUp || failed ? undefined : loadMore}
    />
  );
}
