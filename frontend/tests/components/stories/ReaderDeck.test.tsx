import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";

import ReaderDeck from "@/components/stories/ReaderDeck";
import { toDeck, type ApiDeck } from "@/lib/deck";
import type { ApiStory } from "@/lib/stories";

const story = (n: number): ApiStory => ({
  id: `id-${n}`,
  title_en: `Story ${n}`,
  summary_en: "Body",
  image_url: "",
  category: "civic",
  tier: "national",
  status: "published",
  created_at: "2026-11-27T00:00:00Z",
});

const deck = (numbers: number[], overrides: Partial<ApiDeck> = {}): ApiDeck => ({
  state: numbers.length ? "reading" : "caught_up",
  edition: 1,
  position: 1,
  edition_size: 15,
  read_today: 0,
  cards: numbers.map(story),
  ...overrides,
});

const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;
/** Ids sent to be recorded, one entry per call. */
let sent: string[][];
let readWorks: boolean;
let reloads: (ApiDeck | null)[];

beforeAll(() => {
  if (window.PointerEvent) return;
  class FakePointerEvent extends MouseEvent {
    pointerId = 1;
    pointerType = "touch";
  }
  window.PointerEvent = FakePointerEvent as typeof PointerEvent;
});

beforeEach(() => {
  sent = [];
  readWorks = true;
  reloads = [];
  global.fetch = fetchMock as typeof fetch;
  fetchMock.mockImplementation(async (url, init) => {
    if (String(url) === "/api/me/read") {
      sent.push(JSON.parse(String(init?.body)).story_ids);
      if (!readWorks) throw new TypeError("offline");
      return { ok: true } as Response;
    }
    const next = reloads.shift();
    return { ok: !!next, json: async () => next } as Response;
  });
  // Reduced motion: moves land at once.
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduce") })) as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  jest.restoreAllMocks();
  delete (window as Partial<Window>).matchMedia;
});

const flush = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));

async function open(api: ApiDeck) {
  const view = render(<ReaderDeck initial={toDeck(api)} />);
  await flush();
  return view;
}

async function press(name: "Next story" | "Previous story") {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
}

const top = () => document.querySelector('[data-deck-card="0"] h2')?.textContent;
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const reloadCount = () => fetchMock.mock.calls.filter(([url]) => url === "/api/me/deck").length;

describe("ReaderDeck", () => {
  it("resumes at the next unread card, with nothing to go back to", async () => {
    await open(deck([7, 8], { position: 7 }));

    expect(screen.getByText("7 / 15")).toBeTruthy();
    expect(top()).toBe("Story 7");
    expect(button("Previous story").disabled).toBe(true);
  });

  it("records each card once, as it is shown", async () => {
    await open(deck([1, 2, 3]));
    await press("Next story");
    await press("Previous story");
    await press("Next story");

    expect(sent).toEqual([["id-1"], ["id-2"]]);
  });

  it("keeps moving when a call fails, and sends the card again with the next", async () => {
    readWorks = false;
    await open(deck([1, 2, 3]));
    await press("Next story");
    expect(top()).toBe("Story 2");

    readWorks = true;
    await press("Next story");

    expect(sent).toEqual([["id-1"], ["id-1", "id-2"], ["id-1", "id-2", "id-3"]]);
  });

  it("reloads past the last card and carries on in the same Edition", async () => {
    reloads = [deck([3], { position: 3 })];
    await open(deck([1, 2]));
    await press("Next story");
    expect(reloadCount()).toBe(0);

    await press("Next story");

    expect(top()).toBe("Story 3");
    expect(screen.getByText("3 / 15")).toBeTruthy();
    await press("Previous story");
    expect(top()).toBe("Story 2");
  });

  it("starts the next Edition with nothing behind its first card", async () => {
    reloads = [deck([2], { edition: 2, edition_size: 10 })];
    await open(deck([1], { position: 15 }));

    await press("Next story");

    expect(top()).toBe("Story 2");
    expect(screen.getByText("1 / 10")).toBeTruthy();
    expect(button("Previous story").disabled).toBe(true);
  });

  it("ends on the caught up card, from which Back works", async () => {
    reloads = [deck([], { position: 2 })];
    await open(deck([1]));

    await press("Next story");

    expect(screen.getByRole("heading", { name: "You're all caught up" })).toBeTruthy();
    expect(screen.getByText("1 / 15")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
    await press("Previous story");
    expect(top()).toBe("Story 1");
  });

  it("puts the error card in the next card's place when the reload fails, and Try again retries", async () => {
    reloads = [null, deck([2], { position: 2 })];
    await open(deck([1]));

    await press("Next story");
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load stories");
    expect(top()).toBe("Couldn't load stories");
    expect(screen.getByText("1 / 15")).toBeTruthy();
    expect(button("Previous story").disabled).toBe(true);
    expect(button("Next story").disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush();
    expect(top()).toBe("Story 2");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(reloadCount()).toBe(2);
  });

  it("keeps the error card when Try again fails too", async () => {
    reloads = [null, null];
    await open(deck([1]));

    await press("Next story");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush();

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("1 / 15")).toBeTruthy();
    expect(reloadCount()).toBe(2);
  });

  it("does not repeat a card the server has not recorded yet", async () => {
    readWorks = false;
    reloads = [deck([1])];
    await open(deck([1]));

    await press("Next story");

    expect(top()).toBe("Story 1");
    expect(screen.getByText("1 / 15")).toBeTruthy();
  });

  it("does not move on later if the reader has gone back meanwhile", async () => {
    reloads = [deck([3], { position: 3 })];
    await open(deck([1, 2]));
    await press("Next story");

    fireEvent.click(button("Next story"));
    fireEvent.click(button("Previous story"));
    await flush();

    expect(top()).toBe("Story 1");
  });

  it("reloads on a swipe past the last card", async () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      { left: 0, right: 400, top: 0, bottom: 600, width: 400, height: 600 } as DOMRect,
    );
    delete (window as Partial<Window>).matchMedia;
    jest.useFakeTimers();
    try {
      reloads = [deck([2], { position: 2 })];
      render(<ReaderDeck initial={toDeck(deck([1]))} />);
      const card = document.querySelector('[data-deck-card="0"]') as HTMLElement;
      fireEvent.pointerDown(card, { clientX: 300, pointerId: 1 });
      fireEvent.pointerMove(card, { clientX: 100, pointerId: 1 });
      fireEvent.pointerUp(card, { clientX: 100, pointerId: 1 });
      for (let i = 0; i < 4; i++) {
        await act(async () => {
          await jest.advanceTimersByTimeAsync(300);
        });
      }

      expect(top()).toBe("Story 2");
    } finally {
      jest.useRealTimers();
    }
  });

  it("passes axe", async () => {
    const { container } = await open(deck([1, 2]));

    expect((await axe(container)).violations).toEqual([]);
  });
});
