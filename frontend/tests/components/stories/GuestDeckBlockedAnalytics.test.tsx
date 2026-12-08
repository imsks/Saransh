import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { signIn } from "next-auth/react";

import GuestDeck from "@/components/stories/GuestDeck";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
// An ad blocker or a failed chunk load: importing the SDK rejects.
jest.mock("posthog-js", () => {
  throw new Error("blocked");
});

beforeAll(() => {
  process.env.NEXT_PUBLIC_POSTHOG_KEY = "test-key";
  window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia;
});

afterAll(() => {
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
  delete (window as Partial<Window>).matchMedia;
});

afterEach(() => {
  cleanup();
  document.cookie = "saransh_guest=; Path=/; Max-Age=0";
});

describe("GuestDeck with analytics blocked", () => {
  it("still reads to the end page and signs in", async () => {
    render(<GuestDeck stories={[{ topic: "civic", headline: "Story 1", body: "Body" }]} shownCount={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Next story" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByText("That's all the news for now.")).toBeTruthy();
    expect(signIn).toHaveBeenCalledWith("google", { callbackUrl: "/read" });
  });
});
