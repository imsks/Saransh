import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";

import GuestDeck from "@/components/stories/GuestDeck";
import type { Story } from "@/constants/stories";
import { track } from "@/lib/analytics";
import { readGuestCookie } from "@/lib/guest";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const story = (n: number): Story => ({ id: id(n), topic: "civic", headline: `Story ${n}`, body: "Body" });

beforeAll(() => {
  if (!window.PointerEvent) {
    class FakePointerEvent extends MouseEvent {
      pointerId = 1;
      pointerType = "touch";
    }
    window.PointerEvent = FakePointerEvent as typeof PointerEvent;
  }
});

afterEach(() => {
  cleanup();
  document.cookie = "saransh_guest=; Path=/; Max-Age=0";
  jest.restoreAllMocks();
  jest.clearAllMocks();
  delete (window as Partial<Window>).matchMedia;
});

function instantMotion() {
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduce") })) as typeof window.matchMedia;
}

function swipe(from: number, to: number) {
  const card = document.querySelector('[data-deck-card="0"]') as HTMLElement;
  fireEvent.pointerDown(card, { clientX: from, pointerId: 1 });
  fireEvent.pointerMove(card, { clientX: to, pointerId: 1 });
  fireEvent.pointerUp(card, { clientX: to, pointerId: 1 });
}

describe("GuestDeck", () => {
  it("records only shown cards and reaches the limit end, with back but no next", () => {
    instantMotion();
    const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    document.cookie = `saransh_guest=${encodeURIComponent(JSON.stringify({ day, ids: [id(1), id(2), id(3), id(4)] }))}; Path=/`;
    render(<GuestDeck stories={[story(5), story(6)]} shownCount={4} />);
    const shown = () => readGuestCookie(document.cookie.split("=")[1]);

    expect(screen.getByText("5 / 6")).toBeTruthy();
    expect(shown()).toEqual([1, 2, 3, 4, 5].map(id));
    fireEvent.click(screen.getByRole("button", { name: "Next story" }));
    expect(shown()).toEqual([1, 2, 3, 4, 5, 6].map(id));
    fireEvent.click(screen.getByRole("button", { name: "Next story" }));
    expect(screen.getByText("You've read today's 6 free stories.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
    expect(track).toHaveBeenCalledWith("guest_end_shown", { cards_seen: 6, reason: "limit" });
    fireEvent.click(screen.getByRole("button", { name: "Previous story" }));
    expect(screen.getByRole("heading", { name: "Story 6" })).toBeTruthy();
    expect(shown()).toHaveLength(6);
  });

  it("cannot swipe past an end page and can swipe back to this visit's cards", () => {
    instantMotion();
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      { left: 0, right: 400, top: 0, bottom: 600, width: 400, height: 600 } as DOMRect,
    );
    render(<GuestDeck stories={[story(1)]} shownCount={0} />);
    swipe(300, 100);
    expect(screen.getByText("That's all the news for now.")).toBeTruthy();
    expect(track).toHaveBeenCalledWith("guest_end_shown", { cards_seen: 1, reason: "ran_out" });
    swipe(300, 100);
    expect(screen.getByText("That's all the news for now.")).toBeTruthy();
    swipe(100, 300);
    const top = document.querySelector('[data-deck-card="0"]') as HTMLElement;
    expect(within(top).getByRole("heading", { name: "Story 1" })).toBeTruthy();
  });

  it("tracks each card and the end page once, not again after Back", () => {
    instantMotion();
    render(<GuestDeck stories={[story(5), story(6)]} shownCount={4} />);
    const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

    press("Next story");
    press("Previous story");
    press("Next story");
    press("Next story");
    press("Previous story");
    press("Next story");

    expect(jest.mocked(track).mock.calls).toEqual([
      ["guest_card_viewed", { position: 5, tier: undefined, topic: "civic" }],
      ["guest_card_viewed", { position: 6, tier: undefined, topic: "civic" }],
      ["guest_end_shown", { cards_seen: 6, reason: "limit" }],
    ]);
  });

  it("does not capture pointers from end-card controls", () => {
    instantMotion();
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      { left: 0, right: 400, top: 0, bottom: 600, width: 400, height: 600 } as DOMRect,
    );
    render(<GuestDeck stories={[story(1)]} shownCount={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Next story" }));
    const card = document.querySelector('[data-deck-card="0"]') as HTMLElement;
    const capture = jest.fn();
    card.setPointerCapture = capture;
    for (const name of ["Previous story", "Continue with Google"]) {
      const button = screen.getByRole("button", { name });
      fireEvent.pointerDown(button, { clientX: 200, pointerId: 1 });
      fireEvent.pointerUp(button, { clientX: 200, pointerId: 1 });
    }
    expect(capture).not.toHaveBeenCalled();
  });
});
