"use client";

import { useCallback, useRef, useState } from "react";

import type { Story } from "@/constants/stories";
import { track } from "@/lib/analytics";
import { DECK_API, MAX_READ_BATCH, toDeck, type ApiDeck, type ReaderDeckState } from "@/lib/deck";

import DeckTitle from "./DeckTitle";
import DeckErrorCard from "./DeckErrorCard";
import EndCardSkeleton from "./EndCardSkeleton";
import { readerEndCard } from "./ReaderEndCards";
import SwipeDeck from "./SwipeDeck";

/**
 * What the deck holds after a reload: the same Edition grows (or ends), so Back
 * still reaches its earlier cards; a new Edition replaces it. `null` when the
 * reload brought nothing new, which happens while shown cards are still unrecorded.
 */
function merge(
  held: ReaderDeckState,
  next: ReaderDeckState,
  seen: ReadonlySet<string>,
): ReaderDeckState | null {
  const stories = next.stories.filter((story) => !seen.has(story.id!));
  if (next.status === "reading" && stories.length === 0) return null;
  if (next.edition === held.edition) {
    return { ...next, position: held.position, stories: [...held.stories, ...stories] };
  }
  return { ...next, stories };
}

/** A signed-in reader's current Edition. */
export default function ReaderDeck({ initial }: { initial: ReaderDeckState }) {
  const [deck, setDeck] = useState(initial);
  /** Bumped when a wait ends, so the next Edition or day starts afresh. */
  const [opening, setOpening] = useState(0);
  /** The last reload failed: the error card stands in for the next story. */
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  /** A finished countdown is asking the server what comes next. */
  const [reopening, setReopening] = useState(false);
  const seen = useRef(new Set<string>());
  const unsent = useRef(new Set<string>());
  const sending = useRef(Promise.resolve());
  const loading = useRef(false);
  /** End cards already counted, since Back and forward shows one again. */
  const ends = useRef(new Set<string>());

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
      track("reader_card_viewed", {
        story_id: story.id,
        edition: deck.edition,
        position: deck.position + deck.stories.indexOf(story),
        tier: story.tier,
        topic: story.topic,
      });
      void send();
    },
    [send, deck],
  );

  const onEndShown = useCallback(() => {
    // The error card counts itself.
    const key = `${opening}:${deck.edition}:${deck.status}`;
    if (failed || deck.status === "reading" || ends.current.has(key)) return;
    ends.current.add(key);
    track("reader_end_shown", {
      state: deck.status,
      edition: deck.edition,
      read_today: deck.readToday,
    });
  }, [opening, deck, failed]);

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

  /** When a countdown ends; a server still saying "wait" leaves the deck as it is. */
  const { status, edition, opensAt } = deck;
  const reopen = useCallback(async () => {
    setReopening(true);
    try {
      const response = await fetch(DECK_API.deck, { cache: "no-store" });
      if (!response.ok) return;
      const next = toDeck((await response.json()) as ApiDeck);
      if (next.status === status && next.edition === edition && next.opensAt === opensAt) return;
      setOpening((n) => n + 1);
      setDeck(next);
    } catch {
      // Offline: the countdown asks again.
    } finally {
      setReopening(false);
    }
  }, [status, edition, opensAt]);

  const endCard = failed ? (
    <DeckErrorCard busy={retrying} onRetry={retry} />
  ) : (
    readerEndCard(deck, reopen)
  );

  return (
    <SwipeDeck
      // A new Edition starts at its first card, with nothing behind it.
      key={`${opening}:${deck.edition}`}
      stories={deck.stories}
      title={<DeckTitle />}
      total={deck.editionSize}
      initialCount={deck.position - 1}
      endCard={
        // The skeleton lies over the card, which keeps its countdown running.
        reopening && endCard ? (
          <div className="relative h-full">
            {endCard}
            <EndCardSkeleton overlay />
          </div>
        ) : (
          endCard
        )
      }
      endNav={failed ? "disabled" : "hidden"}
      onStoryShown={onStoryShown}
      onEndShown={onEndShown}
      onPastEnd={deck.status === "reading" && !failed ? loadMore : undefined}
    />
  );
}
