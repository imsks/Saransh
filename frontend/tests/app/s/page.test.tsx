import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { axe } from "jest-axe";
import { cookies } from "next/headers";

import SharedStoryNotFound from "@/app/s/[id]/not-found";
import SharedStoryPage, { dynamic, generateMetadata } from "@/app/s/[id]/page";
import { track } from "@/lib/analytics";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("@/lib/reader", () => ({ getReader: async () => reader }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("next/headers", () => ({ cookies: jest.fn() }));

const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;
let reader: { id: string; name: string } | null = null;
const ID = "00000000-0000-0000-0000-000000000001";
const params = { id: ID };

const apiStory = (overrides: object = {}) => ({
  id: ID,
  title_en: "Parliament passes data bill",
  summary_en: "The Lok Sabha passed the bill by voice vote. It now goes to the Rajya Sabha.",
  image_url: "https://example.com/cover.jpg",
  source_url: "https://example.com/article",
  source_label: "PTI",
  category: "politics",
  tier: "national",
  status: "published",
  created_at: "2026-11-27T00:00:00Z",
  ...overrides,
});

function respondWith(status: number, body: object = apiStory()) {
  fetchMock.mockResolvedValue({ ok: status < 400, status, json: async () => body } as Response);
}

beforeEach(() => {
  global.fetch = fetchMock as typeof fetch;
  process.env.NEXT_PUBLIC_SITE_URL = "https://saransh.example";
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  reader = null;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  jest.clearAllMocks();
});

/** Lets next/link's idle-time prefetch check settle inside act. */
async function settled(ui: JSX.Element) {
  const view = render(ui);
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  return view;
}

async function renderPage() {
  return settled(await SharedStoryPage({ params }));
}

describe("SharedStoryPage", () => {
  it("shows the deck header, the one card and Read today's stories", async () => {
    respondWith(200);
    const { container } = await renderPage();

    expect(screen.getByText("Saransh")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Shared with you");
    expect(screen.getByRole("heading", { name: "Parliament passes data bill" })).toBeTruthy();
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Share this story" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Read today's stories" }).getAttribute("href")).toBe("/read");
    expect(dynamic).toBe("force-dynamic");
  });

  it("has no counter, no deck navigation and no site navbar or footer", async () => {
    respondWith(200);
    const { container } = await renderPage();

    expect(container.textContent).not.toMatch(/\d+ \/ \d+/);
    expect(screen.queryByRole("button", { name: "Next story" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Previous story" })).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("never touches the Guest cookie or read_events", async () => {
    respondWith(200);
    await renderPage();

    expect(cookies).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain("saransh_guest");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(new RegExp(`/stories/${ID}$`));
  });

  it("shows a signed-in reader's initial instead of Sign in", async () => {
    reader = { id: "google-1", name: "Asha" };
    respondWith(200);
    await renderPage();

    expect(screen.getByRole("img", { name: "Asha" }).textContent).toBe("A");
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });

  it("records that the link was opened", async () => {
    respondWith(200);
    await renderPage();

    expect(track).toHaveBeenCalledWith("shared_link_opened", { story_available: true });
  });

  it("opens an old untiered Story", async () => {
    respondWith(200, apiStory({ tier: null, category: "transport", created_at: "2025-01-01T00:00:00Z" }));
    await renderPage();

    expect(screen.getByRole("heading", { name: "Parliament passes data bill" })).toBeTruthy();
  });

  it.each([
    ["an Entertainment Story", () => respondWith(200, apiStory({ category: "entertainment" }))],
    ["a Sports Story", () => respondWith(200, apiStory({ category: "sports" }))],
    ["a missing or unpublished Story", () => respondWith(404)],
  ])("returns the 404 page for %s", async (_, arrange) => {
    arrange();

    await expect(SharedStoryPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("returns the 404 page for a malformed id without calling the API", async () => {
    await expect(SharedStoryPage({ params: { id: "nope" } })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes axe", async () => {
    respondWith(200);
    const { container } = await renderPage();

    expect((await axe(container)).violations).toEqual([]);
  });
});

describe("SharedStoryPage metadata", () => {
  it("builds the link preview from the Story", async () => {
    respondWith(200);
    const metadata = await generateMetadata({ params });

    expect(metadata.title).toBe("Parliament passes data bill");
    expect(metadata.description).toBe("The Lok Sabha passed the bill by voice vote.");
    expect(metadata.alternates?.canonical).toBe(`/s/${ID}`);
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      url: `/s/${ID}`,
      title: "Parliament passes data bill",
      description: "The Lok Sabha passed the bill by voice vote.",
      images: [{ url: "https://example.com/cover.jpg", alt: "Parliament passes data bill" }],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Parliament passes data bill",
      description: "The Lok Sabha passed the bill by voice vote.",
      images: ["https://example.com/cover.jpg"],
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("falls back to the default share image when the Story has none", async () => {
    respondWith(200, apiStory({ image_url: "" }));
    const metadata = await generateMetadata({ params });

    expect(metadata.openGraph).toMatchObject({
      images: [{ url: "https://saransh.example/opengraph-image" }],
    });
    expect(metadata.twitter).toMatchObject({ images: ["https://saransh.example/opengraph-image"] });
  });

  it("is not indexed when the Story isn't available", async () => {
    respondWith(404);
    const metadata = await generateMetadata({ params });

    expect(metadata.title).toBe("This story isn't available.");
    expect(metadata.robots).toMatchObject({ index: false });
    expect(metadata.openGraph).toBeUndefined();
  });
});

describe("SharedStoryNotFound", () => {
  it("says the story isn't available and still offers Read today's stories", async () => {
    await settled(await SharedStoryNotFound());

    expect(screen.getByRole("heading", { name: "This story isn't available." })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Read today's stories" }).getAttribute("href")).toBe("/read");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Share this story" })).toBeNull();
    expect(track).toHaveBeenCalledWith("shared_link_opened", { story_available: false });
  });

  it("passes axe", async () => {
    const { container } = await settled(await SharedStoryNotFound());

    expect((await axe(container)).violations).toEqual([]);
  });
});
