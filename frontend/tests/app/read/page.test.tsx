import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";
import { signIn } from "next-auth/react";

import ReadPage, { dynamic } from "@/app/read/page";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;

const story = (id: string, headline: string) => ({
  id,
  title_en: headline,
  summary_en: "The Lok Sabha passed the bill.",
  image_url: "https://example.com/cover.jpg",
  source_url: "https://example.com/article",
  source_label: "PTI",
  category: "politics",
  tier: "national",
  status: "published",
  created_at: "2026-11-27T00:00:00Z",
});

function respondWith(stories: object[]) {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => stories } as Response);
}

beforeEach(() => {
  global.fetch = fetchMock as typeof fetch;
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  jest.restoreAllMocks();
});

async function renderPage() {
  return render(await ReadPage());
}

describe("ReadPage", () => {
  it("renders the first card of the Guest feed, counted out of 6", async () => {
    respondWith([story("1", "Parliament passes data bill"), story("2", "RBI holds rates")]);
    await renderPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Today's edition");
    expect(screen.getByText("1 / 6")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Parliament passes data bill" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous story" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next story" })).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/feed\/guest$/);
    expect(fetchMock.mock.calls[0][1]).toEqual({ cache: "no-store" });
    expect(dynamic).toBe("force-dynamic");
  });

  it("has its own header and no site navbar or footer", async () => {
    respondWith([]);
    const { container } = await renderPage();

    expect(screen.getByText("Saransh")).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(container.querySelector("footer")).toBeNull();
  });

  it("starts Google sign-in from the header, returning to the deck", async () => {
    respondWith([]);
    await renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(signIn).toHaveBeenCalledWith("google", { callbackUrl: "/read" });
  });

  it.each([
    ["has no Stories", () => respondWith([])],
    ["fails", () => fetchMock.mockResolvedValueOnce({ ok: false, status: 503 } as Response)],
    ["is unreachable", () => fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"))],
  ])("shows an empty state when the API %s", async (_, arrange) => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    arrange();
    await renderPage();

    expect(screen.getByText("No stories yet. Check back soon.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
  });

  it("passes axe", async () => {
    respondWith([story("1", "Parliament passes data bill")]);
    const { container } = await renderPage();

    expect((await axe(container)).violations).toEqual([]);
  });
});
