import type { Story } from "@/constants/stories";
import { toStory, type ApiStory } from "@/lib/stories";

/** The Next.js routes the browser calls; they add the internal key on the server. */
export const DECK_API = { deck: "/api/me/deck", read: "/api/me/read" } as const;

/** Matches the API's limit on `story_ids`. */
export const MAX_READ_BATCH = 50;

export interface ApiDeck {
  state: "reading" | "caught_up";
  edition: number;
  position: number;
  edition_size: number;
  read_today: number;
  cards: ApiStory[];
}

export interface ReaderDeckState {
  caughtUp: boolean;
  edition: number;
  /** The place in the Edition of the first of `stories`, from 1. */
  position: number;
  editionSize: number;
  /** Stories read today; 0 with `caughtUp` means there were none to read at all. */
  readToday: number;
  stories: Story[];
}

export function toDeck(deck: ApiDeck): ReaderDeckState {
  return {
    caughtUp: deck.state === "caught_up",
    edition: deck.edition,
    position: deck.position,
    editionSize: deck.edition_size,
    readToday: deck.read_today,
    stories: deck.cards.map(toStory),
  };
}
