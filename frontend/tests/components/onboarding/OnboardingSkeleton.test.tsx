import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";

import OnboardingSkeleton from "@/components/onboarding/OnboardingSkeleton";

afterEach(cleanup);

describe("OnboardingSkeleton", () => {
  it("announces the load, only appears after 300ms and shows the form's shape", () => {
    const { container } = render(<OnboardingSkeleton />);

    expect(screen.getByRole("status").textContent).toBe("Loading your setup");
    expect((container.firstChild as HTMLElement).className).toContain("reveal-late");
    const shapes = Array.from(container.querySelectorAll(".skeleton"));
    expect(shapes.filter((shape) => shape.className.includes("h-12"))).toHaveLength(2);
    expect(shapes.filter((shape) => shape.className.includes("h-11 rounded-full"))).toHaveLength(11);
    expect(shapes.at(-1)!.className).toContain("h-[52px]");
  });
});
