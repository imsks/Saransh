import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";

import StoryCard from "@/components/stories/StoryCard";
import ShareButton, { LINK_COPIED_MS } from "@/components/stories/ShareButton";
import { track } from "@/lib/analytics";

jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

const ID = "00000000-0000-0000-0000-000000000001";
const HEADLINE = "Parliament passes data bill";
const LINK = `http://localhost/s/${ID}`;

const share = jest.fn<Promise<void>, [ShareData]>();
const writeText = jest.fn<Promise<void>, [string]>();

function setNavigator({ withShare = true, withClipboard = true } = {}) {
  Object.defineProperty(navigator, "share", { configurable: true, value: withShare ? share : undefined });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: withClipboard ? { writeText } : undefined,
  });
}

beforeEach(() => {
  share.mockResolvedValue(undefined);
  writeText.mockResolvedValue(undefined);
  setNavigator();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.clearAllMocks();
});

async function clickShare() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Share this story" }));
  });
}

describe("ShareButton on a card", () => {
  it("sits in the Topic row of a real Story, as a 44px target with an 18px icon", () => {
    render(<StoryCard story={{ id: ID, topic: "civic", headline: HEADLINE, body: "Body." }} />);

    const button = screen.getByRole("button", { name: "Share this story" });
    expect(button.className).toContain("size-11");
    expect(button.className).toContain("text-ink");
    expect(button.querySelector("svg")?.getAttribute("width")).toBe("18");
    expect(screen.getByText("Civic").parentElement!.contains(button)).toBe(true);
  });

  it("is absent from a landing sample card, which has no id", () => {
    const { container } = render(<StoryCard story={{ topic: "civic", headline: HEADLINE, body: "Body." }} />);

    expect(screen.queryByRole("button", { name: "Share this story" })).toBeNull();
    expect(container.querySelector("[data-share-slot]")).not.toBeNull();
  });
});

describe("ShareButton", () => {
  it("opens the share sheet with the headline and the absolute link", async () => {
    render(<ShareButton id={ID} headline={HEADLINE} />);
    await clickShare();

    expect(share).toHaveBeenCalledWith({ title: HEADLINE, url: LINK });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(track).toHaveBeenCalledWith("share_clicked", { method: "sheet" });
  });

  it("does nothing more when the reader cancels the sheet", async () => {
    share.mockRejectedValueOnce(new DOMException("Share canceled", "AbortError"));
    render(<ShareButton id={ID} headline={HEADLINE} />);
    await clickShare();

    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(track).not.toHaveBeenCalled();
  });

  it.each([
    ["there is no share sheet", () => setNavigator({ withShare: false })],
    ["the share sheet fails", () => share.mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"))],
  ])("copies the link and says so for about 2 seconds when %s", async (_, arrange) => {
    jest.useFakeTimers();
    arrange();
    render(<ShareButton id={ID} headline={HEADLINE} />);
    await clickShare();

    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(screen.getByRole("status").textContent).toBe("Link copied");
    expect(track).toHaveBeenCalledWith("share_clicked", { method: "copy" });

    act(() => {
      jest.advanceTimersByTime(LINK_COPIED_MS - 1);
    });
    expect(screen.getByRole("status").textContent).toBe("Link copied");
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByRole("status").textContent).toBe("");
    expect(LINK_COPIED_MS).toBe(2000);
  });

  it("shows nothing when the link can't be copied either", async () => {
    setNavigator({ withShare: false, withClipboard: false });
    render(<ShareButton id={ID} headline={HEADLINE} />);
    await clickShare();

    expect(screen.getByRole("status").textContent).toBe("");
    expect(track).not.toHaveBeenCalled();
  });

  it("passes axe, including while Link copied shows", async () => {
    setNavigator({ withShare: false });
    const { container } = render(<ShareButton id={ID} headline={HEADLINE} />);
    expect((await axe(container)).violations).toEqual([]);

    await clickShare();
    expect((await axe(container)).violations).toEqual([]);
  });
});
