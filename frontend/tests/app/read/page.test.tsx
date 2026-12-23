import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";
import { signIn } from "next-auth/react";

import ReadPage, { dynamic } from "@/app/read/page";
import { ERROR_SKELETON_MS } from "@/components/stories/DeckError";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
jest.mock("@/lib/reader", () => ({ getReader: async () => reader }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("next/headers", () => ({ cookies: () => ({ get: () => cookieValue ? { value: cookieValue } : undefined }) }));

const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;
let cookieValue: string | undefined;
let reader: { id: string; name: string } | null = null;
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const cookie = (ids: string[], daysAgo = 0) => encodeURIComponent(JSON.stringify({
  day: new Date(Date.now() + 330 * 60_000 - daysAgo * 86_400_000).toISOString().slice(0, 10),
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
  mockRefresh.mockClear();
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  cookieValue = undefined;
  reader = null;
  document.cookie = "saransh_guest=; Path=/; Max-Age=0";
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function renderPage() {
  return render(await ReadPage());
}

/** The deck error shows the skeleton first; needs fake timers from before the render. */
async function errorCard() {
  await act(async () => {
    jest.advanceTimersByTime(ERROR_SKELETON_MS);
  });
  return screen.getByRole("alert");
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

  it("says there are no stories yet when there were none from the start", async () => {
    respondWith([]);
    await renderPage();

    const empty = screen.getByRole("status");
    expect(empty.textContent).toContain("No stories to show yet");
    expect(empty.textContent).toContain("New stories come in through the day. Check back in a little while.");
    expect(empty.querySelector("button")).toBeNull();
    expect(screen.getByText("0 stories")).toBeTruthy();
    expect((document.querySelector("[data-progress]") as HTMLElement).style.width).toBe("0%");
    expect(screen.queryByText("Swipe for the next story")).toBeNull();
    expect(screen.queryByText("That's all the news for now.")).toBeNull();
  });

  it("shows the guest end page, not the empty card, once the guest has seen a story", async () => {
    cookieValue = cookie([id(1)]);
    respondWith([]);
    await renderPage();

    expect(screen.getByText("That's all the news for now.")).toBeTruthy();
    expect(screen.queryByText("No stories to show yet")).toBeNull();
  });

  it.each([
    ["returns 404", () => fetchMock.mockResolvedValueOnce({ ok: false, status: 404 } as Response)],
    ["fails", () => fetchMock.mockResolvedValueOnce({ ok: false, status: 503 } as Response)],
    ["is unreachable", () => fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"))],
  ])("shows the deck error, not the end page, when the API %s", async (_, arrange) => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.useFakeTimers();
    arrange();
    await renderPage();

    expect(screen.getByRole("status").textContent).toBe("Loading today's stories");
    expect(screen.queryByRole("alert")).toBeNull();
    expect((await errorCard()).textContent).toContain("Couldn't load stories");
    expect(screen.queryByText("That's all the news for now.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("shows the skeleton at once while Try again reloads, then the error again if it still fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.useFakeTimers();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 } as Response);
    await renderPage();
    await errorCard();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("status").textContent).toBe("Loading today's stories");
    expect(screen.getByRole("status").parentElement!.className).not.toContain("reveal-late");
    expect(screen.queryByRole("alert")).toBeNull();

    expect(await errorCard()).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("deck error passes axe", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.useFakeTimers();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 } as Response);
    const { container } = await renderPage();
    await errorCard();
    jest.useRealTimers();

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
    expect(screen.getByText("You've read today's 6 free stories.")).toBeTruthy();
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
    cookieValue = cookie([id(1)]);
    respondWith([]);
    const { container } = await renderPage();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("passes axe on the empty card", async () => {
    respondWith([]);
    const { container } = await renderPage();
    expect((await axe(container)).violations).toEqual([]);
  });
});

describe("ReadPage for a signed-in reader", () => {
  const deck = (overrides: object = {}) => ({
    state: "reading",
    edition: 1,
    position: 7,
    edition_size: 15,
    read_today: 6,
    cards: [story(id(7), "Seventh story")],
    ...overrides,
  });

  /** The page asks for the deck and the User together, after recording any Guest cards. */
  function respond(
    deckResponse: object | null,
    me: object | null = { name: "Asha Rao" },
    read: object | null = { read_today: 6 },
  ) {
    fetchMock.mockImplementation(async (url) => {
      const path = String(url);
      const body = path.endsWith("/me/deck") ? deckResponse : path.endsWith("/me/read") ? read : me;
      const ok = body !== null;
      return { ok, status: ok ? 200 : 503, json: async () => body ?? {} } as Response;
    });
  }

  const readCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/api/v1/me/read"));
  const browserCookie = () => document.cookie.split("; ").find((c) => c.startsWith("saransh_guest="))
    ?.slice("saransh_guest=".length);

  /** The Guest cookie as the browser holds it and sends it to the server. */
  function guestCookie(value: string) {
    document.cookie = `saransh_guest=${value}; Path=/`;
    cookieValue = value;
  }

  beforeEach(() => {
    reader = { id: "google-1", name: "Google Name" };
  });

  it("shows the avatar and the position in the Edition, with no Sign in", async () => {
    respond(deck());
    await renderPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Today's edition");
    expect(screen.getByText("7 / 15")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Seventh story" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Asha Rao" }).textContent).toBe("A");
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    const calls = fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/v1/"));
    expect(calls).toHaveLength(2);
    for (const [url, init] of calls) {
      expect(String(url)).not.toContain("/feed/guest");
      expect(init?.headers).toMatchObject({ "X-User-Id": "google-1" });
    }
  });

  it("falls back to the Google name when the User can't be read", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    respond(deck(), null);
    await renderPage();

    expect(screen.getByRole("img", { name: "Google Name" }).textContent).toBe("G");
  });

  it("shows that the reader is caught up", async () => {
    respond(deck({ state: "caught_up", cards: [] }));
    await renderPage();

    expect(screen.getByRole("heading", { name: "You're all caught up" })).toBeTruthy();
    expect(screen.getByText("6 / 15")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
  });

  it("says there are no stories yet when the reader has nothing at all to read today", async () => {
    respond(deck({ state: "caught_up", cards: [], position: 1, read_today: 0 }));
    await renderPage();

    expect(screen.getByRole("status").textContent).toContain("No stories to show yet");
    expect(screen.queryByRole("heading", { name: "You're all caught up" })).toBeNull();
  });

  it("shows the deck error when the deck can't be loaded", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.useFakeTimers();
    respond(null);
    await renderPage();

    expect((await errorCard()).textContent).toContain("Couldn't load stories");
  });

  it("carries today's Guest cards over once, then clears the cookie", async () => {
    const guestIds = Array.from({ length: 6 }, (_, i) => id(i + 1));
    guestCookie(cookie(guestIds));
    respond(deck());
    await renderPage();

    expect(readCalls()).toHaveLength(1);
    const [, init] = readCalls()[0];
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ "X-User-Id": "google-1" });
    expect(JSON.parse(String(init?.body))).toEqual({ story_ids: guestIds });
    const order = fetchMock.mock.calls.map(([url]) => String(url));
    expect(order.findIndex((url) => url.endsWith("/me/read")))
      .toBeLessThan(order.findIndex((url) => url.endsWith("/me/deck")));
    expect(screen.getByText("7 / 15")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Seventh story" })).toBeTruthy();
    expect(browserCookie()).toBeUndefined();

    cleanup();
    cookieValue = browserCookie();
    await renderPage();

    expect(readCalls()).toHaveLength(1);
  });

  it("drops a Guest cookie from an earlier IST day without sending it", async () => {
    guestCookie(cookie([id(1), id(2)], 1));
    respond(deck({ position: 1, read_today: 0 }));
    await renderPage();

    expect(readCalls()).toHaveLength(0);
    expect(screen.getByText("1 / 15")).toBeTruthy();
    expect(browserCookie()).toBeUndefined();
  });

  it("keeps the Guest cookie and still shows the deck when the call fails", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const value = cookie([id(1), id(2), id(3)]);
    guestCookie(value);
    respond(deck({ position: 1, read_today: 0 }), { name: "Asha Rao" }, null);
    await renderPage();

    expect(readCalls()).toHaveLength(1);
    expect(screen.getByText("1 / 15")).toBeTruthy();
    expect(browserCookie()).toBe(value);

    cleanup();
    respond(deck());
    await renderPage();

    expect(readCalls()).toHaveLength(2);
    expect(screen.getByText("7 / 15")).toBeTruthy();
    expect(browserCookie()).toBeUndefined();
  });

  it("sends nothing when there is no Guest cookie", async () => {
    respond(deck());
    await renderPage();

    expect(readCalls()).toHaveLength(0);
  });

  it("passes axe", async () => {
    respond(deck());
    const { container } = await renderPage();

    expect((await axe(container)).violations).toEqual([]);
  });
});
