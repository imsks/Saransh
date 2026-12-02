import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";
import { signIn } from "next-auth/react";

import ReadPage, { dynamic } from "@/app/read/page";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("next/headers", () => ({ cookies: () => ({ get: () => cookieValue ? { value: cookieValue } : undefined }) }));

const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;
let cookieValue: string | undefined;
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const cookie = (ids: string[]) => encodeURIComponent(JSON.stringify({
  day: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10),
  ids,
}));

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
  cookieValue = undefined;
  document.cookie = "saransh_guest=; Path=/; Max-Age=0";
  jest.restoreAllMocks();
});

async function renderPage() {
  return render(await ReadPage());
}

describe("ReadPage", () => {
  it("renders the first card of the Guest feed, counted out of 6", async () => {
    respondWith([story(id(1), "Parliament passes data bill"), story(id(2), "RBI holds rates")]);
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

  it("shows the guest end page when the API has no Stories", async () => {
    respondWith([]);
    await renderPage();

    expect(screen.getByText("That's all the news for now.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
  });

  it.each([
    ["returns 404", () => fetchMock.mockResolvedValueOnce({ ok: false, status: 404 } as Response)],
    ["fails", () => fetchMock.mockResolvedValueOnce({ ok: false, status: 503 } as Response)],
    ["is unreachable", () => fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"))],
  ])("shows the deck error, not the end page, when the API %s", async (_, arrange) => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
    arrange();
    await renderPage();

    expect(screen.getByRole("alert").textContent).toContain("Couldn't load stories");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.queryByText("That's all the news for now.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
  });

  it("deck error passes axe", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 } as Response);
    const { container } = await renderPage();

    expect((await axe(container)).violations).toEqual([]);
  });

  it("excludes previously shown ids and continues the count", async () => {
    cookieValue = cookie([id(1), id(2), id(3)]);
    respondWith([story(id(4), "Fourth story")]);
    await renderPage();

    expect(screen.getByText("4 / 6")).toBeTruthy();
    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.searchParams.get("exclude")).toBe([id(1), id(2), id(3)].join(","));
  });

  it("sends a returning guest with six shown straight to the limit end", async () => {
    cookieValue = cookie(Array.from({ length: 6 }, (_, i) => id(i + 1)));
    await renderPage();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText("6 / 6")).toBeTruthy();
    expect(screen.getByText("That's today's 6 guest stories.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Previous story" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(signIn).toHaveBeenCalledWith("google", { callbackUrl: "/read" });
  });

  it("passes axe", async () => {
    respondWith([story(id(1), "Parliament passes data bill")]);
    const { container } = await renderPage();

    expect((await axe(container)).violations).toEqual([]);
  });

  it("passes axe on the guest end page", async () => {
    respondWith([]);
    const { container } = await renderPage();
    expect((await axe(container)).violations).toEqual([]);
  });
});
