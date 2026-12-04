import type { Story } from "@/constants/stories";
import { toStory, type ApiStory } from "@/lib/stories";

/** The Next.js routes the browser calls; they add the internal key on the server. */
export const DECK_API = { deck: "/api/me/deck", read: "/api/me/read" } as const;

/** Matches the API's limit on `story_ids`. */
export const MAX_READ_BATCH = 50;

/** Matches the API's `EDITION_SIZES`. */
export const EDITION_SIZES = [15, 15, 10, 10] as const;
export const DAILY_CARDS = 50;

export type DeckStatus = "reading" | "caught_up" | "edition_done" | "day_done";

export interface ApiDeck {
  state: DeckStatus;
  edition: number;
  position: number;
  edition_size: number;
  read_today: number;
  cards: ApiStory[];
  next_opens_at?: string | null;
  resets_at?: string | null;
}

export interface ReaderDeckState {
  status: DeckStatus;
  edition: number;
  /** The place in the Edition of the first of `stories`, from 1. */
  position: number;
  editionSize: number;
  /** Stories read today; 0 with `caught_up` means there were none to read at all. */
  readToday: number;
  /** ISO time the next Edition opens (edition_done) or the day resets (day_done). */
  opensAt: string | null;
  stories: Story[];
}

export function toDeck(deck: ApiDeck): ReaderDeckState {
  return {
    status: deck.state,
    edition: deck.edition,
    position: deck.position,
    editionSize: deck.edition_size,
    readToday: deck.read_today,
    opensAt: deck.next_opens_at ?? deck.resets_at ?? null,
    stories: deck.cards.map(toStory),
  };
}
