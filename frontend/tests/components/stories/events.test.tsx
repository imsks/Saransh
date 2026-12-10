import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";

import DeckEmpty from "@/components/stories/DeckEmpty";
import DeckErrorCard from "@/components/stories/DeckErrorCard";
import ReaderDeck from "@/components/stories/ReaderDeck";
import StoryCard from "@/components/stories/StoryCard";
import type { Story } from "@/constants/stories";
import { track } from "@/lib/analytics";
import type { ReaderDeckState } from "@/lib/deck";

jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

const story: Story = {
  id: "00000000-0000-0000-0000-000000000001",
  topic: "civic",
  tier: "national",
  headline: "Headline",
  body: "Body",
  source: "PIB",
  sourceUrl: "https://pib.gov.in/x",
};

const deck: ReaderDeckState = {
  status: "reading",
  edition: 2,
  position: 3,
  editionSize: 15,
  readToday: 17,
  opensAt: null,
  stories: [story],
};

afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});

describe("analytics events", () => {
  it("counts a reader's card with its place in the Edition", () => {
    global.fetch = jest.fn(async () => ({ ok: true })) as unknown as typeof fetch;
    render(<ReaderDeck initial={deck} />);

    expect(track).toHaveBeenCalledWith("reader_card_viewed", {
      story_id: story.id,
      edition: 2,
      position: 3,
      tier: "national",
      topic: "civic",
    });
  });

  it("counts a reader's end card once", () => {
    render(<ReaderDeck initial={{ ...deck, status: "caught_up", stories: [] }} />);

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("reader_end_shown", {
      state: "caught_up",
      edition: 2,
      read_today: 17,
    });
  });

  it("counts opening the original", () => {
    render(<StoryCard story={story} />);

    fireEvent.click(screen.getByRole("link"));

    expect(track).toHaveBeenCalledWith("source_clicked", {
      story_id: story.id,
      source: "PIB",
      tier: "national",
      topic: "civic",
    });
  });

  it("counts the error card and its retry", () => {
    const onRetry = jest.fn();
    render(<DeckErrorCard onRetry={onRetry} />);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(jest.mocked(track).mock.calls).toEqual([["deck_error_shown"], ["deck_retry_clicked"]]);
    expect(onRetry).toHaveBeenCalled();
  });

  it("counts an empty deck", () => {
    render(<DeckEmpty />);

    expect(track).toHaveBeenCalledWith("deck_empty_shown");
  });
});
