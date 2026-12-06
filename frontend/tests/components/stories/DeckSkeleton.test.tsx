import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";

import DeckSkeleton from "@/components/stories/DeckSkeleton";

afterEach(cleanup);

describe("DeckSkeleton", () => {
  it("announces the load and only appears after 300ms", () => {
    const { container } = render(<DeckSkeleton />);

    expect(screen.getByRole("status").textContent).toBe("Loading today's stories");
    expect((container.firstChild as HTMLElement).className).toContain("reveal-late");
  });

  it("appears at once for a retry the reader asked for", () => {
    const { container } = render(<DeckSkeleton immediate />);
    expect((container.firstChild as HTMLElement).className).not.toContain("reveal-late");
  });

  it("keeps the deck's frame: title, a card of shapes, and faded circles with Loading…", () => {
    const { container } = render(<DeckSkeleton />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Today's edition");
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(8);
    const image = container.querySelector(".skeleton")!;
    expect(image.className).toContain("aspect-[1.91/1]");
    expect(image.className).toContain("compact:aspect-[3/1]");
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(container.querySelectorAll(".opacity-35")).toHaveLength(2);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("passes axe", async () => {
    const { container } = render(<DeckSkeleton />);
    expect((await axe(container)).violations).toEqual([]);
  });
});
