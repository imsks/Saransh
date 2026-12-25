import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";
import { readFileSync } from "fs";
import { join } from "path";
import { axe } from "jest-axe";

import { endCardClass } from "@/components/stories/EndCard";
import EndCardSkeleton from "@/components/stories/EndCardSkeleton";

afterEach(cleanup);

describe("EndCardSkeleton", () => {
  it("waits 300ms before it shows, so a fast load never flashes it", () => {
    const { container } = render(<EndCardSkeleton />);

    expect((container.firstElementChild as HTMLElement).className).toContain("reveal-late");
    const css = readFileSync(join(__dirname, "../../../src/app/globals.css"), "utf8");
    expect(css).toMatch(/\.reveal-late \{\s*animation: reveal 0s 300ms both/);
  });

  it("has the card's shape: icon circle, headline, countdown box, four edition bars", () => {
    const { container } = render(<EndCardSkeleton />);
    const card = container.querySelector("[data-end-skeleton]") as HTMLElement;

    expect(card.className).toBe(endCardClass);
    const bones = Array.from(card.querySelectorAll(".skeleton")) as HTMLElement[];
    expect(bones[0].className).toContain("rounded-full");
    expect(bones[0].className).toContain("size-[52px]");
    expect(card.querySelector(".border-line.bg-card .skeleton")).not.toBeNull();
    expect(card.querySelectorAll(".flex.w-full.gap-1\\.5 > div")).toHaveLength(4);
  });

  it("is hidden from screen readers except for a polite status", () => {
    const { container } = render(<EndCardSkeleton />);

    expect(screen.getByRole("status").textContent).toBe("Loading your edition");
    container.querySelectorAll(".skeleton").forEach((bone) => {
      expect(bone.getAttribute("aria-hidden")).toBe("true");
    });
  });

  it("lies over the card it stands in for when asked", () => {
    const { container } = render(<EndCardSkeleton overlay />);

    expect((container.firstElementChild as HTMLElement).className).toContain("absolute inset-0");
  });

  it("stands still under reduced motion", () => {
    const css = readFileSync(join(__dirname, "../../../src/app/globals.css"), "utf8");

    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[^@]*\.skeleton \{\s*animation: none !important/);
  });

  it("passes axe", async () => {
    const { container } = render(<EndCardSkeleton />);

    expect((await axe(container)).violations).toEqual([]);
  });
});
