import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";
import type { ReactElement } from "react";

import DeckEmpty from "@/components/stories/DeckEmpty";
import DeckErrorCard from "@/components/stories/DeckErrorCard";
import EndCard from "@/components/stories/EndCard";
import { readerEndCard } from "@/components/stories/ReaderEndCards";
import type { ReaderDeckState } from "@/lib/deck";

jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

afterEach(cleanup);

const state = (overrides: Partial<ReaderDeckState>): ReaderDeckState => ({
  status: "edition_done",
  edition: 1,
  position: 16,
  editionSize: 15,
  readToday: 15,
  opensAt: new Date(Date.now() + 3_600_000).toISOString(),
  stories: [],
  ...overrides,
});

/** The card an end screen renders, whichever way it is built. */
function renderCard(ui: ReactElement | undefined) {
  const view = render(ui as ReactElement);
  const card = view.container.querySelector("article, [role='alert'], [role='status']") as HTMLElement;
  return { ...view, card };
}

const screens: [string, () => ReactElement | undefined][] = [
  ["edition done", () => readerEndCard(state({ status: "edition_done" }), jest.fn())],
  ["day done", () => readerEndCard(state({ status: "day_done", edition: 4 }), jest.fn())],
  ["caught up", () => readerEndCard(state({ status: "caught_up", opensAt: null, readToday: 3 }), jest.fn())],
  ["no stories yet", () => <DeckEmpty />],
  ["network lost", () => <DeckErrorCard onRetry={jest.fn()} />],
];

describe("EndCard", () => {
  it.each(screens)("%s is left-aligned and vertically centred", (_name, build) => {
    const { card } = renderCard(build());

    expect(card.className).toContain("items-start");
    expect(card.className).toContain("justify-center");
    expect(card.className).toContain("text-left");
    expect(card.className).not.toContain("items-center");
    expect(card.className).not.toContain("text-center");
  });

  it.each(screens)("%s uses theme tokens only, never a hex colour", (_name, build) => {
    const { container } = renderCard(build());

    expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![^<]*<\/style)/);
  });

  it.each([
    ["edition done", () => readerEndCard(state({ status: "edition_done" }), jest.fn())],
    ["day done", () => readerEndCard(state({ status: "day_done", edition: 4 }), jest.fn())],
  ])("%s shows a green tick on a light green circle with a 1.5px green border", (_name, build) => {
    const { container } = renderCard(build());
    const badge = container.querySelector("[data-tone]") as HTMLElement;

    expect(badge.getAttribute("data-tone")).toBe("success");
    expect(badge.className).toContain("rounded-full");
    expect(badge.className).toContain("border-[1.5px]");
    expect(badge.className).toContain("border-green");
    expect(badge.className).toContain("bg-green-tint");
    expect(badge.className).toContain("text-green");
    expect(badge.querySelector("path")?.getAttribute("d")).toBe("M20 6 9 17l-5-5");
  });

  it("network lost shows an amber no-wifi icon on a light amber circle, never red", () => {
    const { container } = renderCard(<DeckErrorCard onRetry={jest.fn()} />);
    const badge = container.querySelector("[data-tone]") as HTMLElement;

    expect(badge.getAttribute("data-tone")).toBe("warning");
    expect(badge.className).toContain("border-[1.5px]");
    expect(badge.className).toContain("border-amber");
    expect(badge.className).toContain("bg-amber-tint");
    expect(badge.className).toContain("text-amber");
    expect(badge.className).not.toMatch(/red/);
    expect(badge.querySelector("path")?.getAttribute("d")).toContain("a15 15 0 0 1 20 0");
  });

  it.each([
    ["caught up", () => readerEndCard(state({ status: "caught_up", opensAt: null, readToday: 3 }), jest.fn())],
    ["no stories yet", () => <DeckEmpty />],
  ])("%s shows the app mark, not a tick", (_name, build) => {
    const { container } = renderCard(build());

    expect(screen.getByTestId("app-mark").getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("[data-tone]")).toBeNull();
  });

  it("keeps 'Today: N of 50 stories' centred while the rest is left-aligned", () => {
    renderCard(readerEndCard(state({ status: "edition_done" }), jest.fn()));
    const line = screen.getByText("Today: 15 of 50 stories");

    expect(line.className).toContain("text-center");
    expect(line.className).toContain("w-full");
    expect(screen.getByRole("heading", { name: "You're done for now" }).className).not.toContain("text-center");
  });

  it("puts a card's own footer line in the centred footer style", () => {
    render(
      <EndCard icon={<span />} headline="Done">
        <p>Body line</p>
      </EndCard>,
    );

    expect(screen.getByRole("article").className).toContain("text-left");
  });

  it.each(screens)("%s passes axe", async (_name, build) => {
    const { container } = renderCard(build());

    expect((await axe(container)).violations).toEqual([]);
  });
});
