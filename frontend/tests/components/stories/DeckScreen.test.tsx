import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";

import DeckScreen from "@/components/stories/DeckScreen";

afterEach(cleanup);

function renderScreen() {
  render(
    <DeckScreen action={<button type="button">Sign in</button>}>
      <p>Card</p>
    </DeckScreen>,
  );
  const frame = screen.getByRole("banner").parentElement!;
  return { frame, backdrop: frame.parentElement! };
}

describe("DeckScreen", () => {
  it("renders the header action and the deck", () => {
    renderScreen();
    expect(screen.getByRole("link", { name: "Saransh" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("main").textContent).toBe("Card");
  });

  it("shows the app mark before the wordmark, hidden from screen readers", () => {
    renderScreen();
    const link = screen.getByRole("link", { name: "Saransh" });
    const mark = screen.getByTestId("app-mark");

    expect(link.contains(mark)).toBe(true);
    expect(link.firstElementChild).toBe(mark);
    expect(mark.getAttribute("aria-hidden")).toBe("true");
    expect(mark.className).toContain("size-7");
    expect(link.className).toContain("gap-2");
    expect(link.textContent).toBe("Saransh");
  });

  it("puts the deck on a black backdrop, centred on a bigger screen", () => {
    const { backdrop } = renderScreen();
    expect(backdrop.className).toContain("min-h-dvh");
    expect(backdrop.className).toContain("bg-backdrop");
    expect(backdrop.className).toContain("items-center");
    expect(backdrop.className).toContain("sm:justify-center");
    expect(backdrop.className).toContain("sm:py-6");
  });

  it("fills a phone, and caps its height with rounded corners on a bigger screen", () => {
    const { frame } = renderScreen();
    expect(frame.className).toContain("h-dvh");
    expect(frame.className).toContain("min-h-[704px]");
    expect(frame.className).toContain("max-w-[430px]");
    expect(frame.className).toContain("bg-paper");
    expect(frame.className).toContain("sm:h-[min(880px,calc(100dvh_-_48px))]");
    expect(frame.className).toContain("sm:rounded-[28px]");
    expect(frame.className).toContain("sm:overflow-hidden");
  });
});
