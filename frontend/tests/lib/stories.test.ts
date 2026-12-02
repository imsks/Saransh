import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";

import { logger } from "@/lib/logger";
import type { ApiStory } from "@/lib/stories";
import { fetchSharedStory, firstSentence, isOfficialSource, toStory, topicFor } from "@/lib/stories";

function apiStory(overrides: Partial<ApiStory> = {}): ApiStory {
  return {
    id: "story-1",
    title_en: "Parliament passes data bill",
    summary_en: "The Lok Sabha passed the bill by voice vote.",
    image_url: "https://example.com/cover.jpg",
    source_url: "https://example.com/canonical",
    source_label: "PTI",
    category: "National",
    state: "Parliament",
    status: "published",
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

describe("toStory", () => {
  it("maps an API story into a card", () => {
    const story = toStory(apiStory());

    expect(story.headline).toBe("Parliament passes data bill");
    expect(story.body).toContain("Lok Sabha");
    expect(story.source).toBe("PTI");
    expect(story.sourceUrl).toBe("https://example.com/canonical");
    expect(story.official).toBe(false);
    expect(story.topic).toBe("civic");
    expect(story.imageUrl).toBe("https://example.com/cover.jpg");
  });

  it("leaves imageUrl undefined when the API sends an empty image_url", () => {
    const story = toStory(
      apiStory({ image_url: "", category: "State", state: "Bihar" }),
    );

    expect(story.imageUrl).toBeUndefined();
  });

  it("never credits Saransh when the citation fields are empty", () => {
    const story = toStory(
      apiStory({ source_url: "", source_label: null }),
    );

    expect(story.sourceUrl).toBeUndefined();
    expect(story.source).toBeUndefined();
  });

  it("passes created_at through for the time line", () => {
    const story = toStory(apiStory({ created_at: "2026-11-24T08:00:00Z" }));
    expect(story.createdAt).toBe("2026-11-24T08:00:00Z");
  });

  it("sets the tick from the source", () => {
    expect(
      toStory(apiStory({ source_url: "https://pib.gov.in/release" })).official,
    ).toBe(true);
  });
});

describe("isOfficialSource", () => {
  it.each([
    ["https://gov.in/page", null],
    ["https://nic.in/page", null],
    ["https://pib.gov.in/PressRelease", null],
    ["https://www.mha.nic.in/notice", null],
    ["https://PIB.GOV.IN/release", null],
    ["https://rbi.org.in/press", "Reserve Bank of India"],
    [null, "rbi"],
  ])("ticks %s / %s", (url, label) => {
    expect(isOfficialSource(url, label)).toBe(true);
  });

  it.each([
    ["https://gov.in.example.com/fake", null],
    ["https://notgov.in/page", null],
    ["https://example.com/gov.in", null],
    ["https://www.thehindu.com/news", "The Hindu"],
    ["not a url", "PTI"],
    [null, null],
  ])("does not tick %s / %s", (url, label) => {
    expect(isOfficialSource(url, label)).toBe(false);
  });
});

describe("topicFor", () => {
  it("matches an exact topic key", () => {
    expect(topicFor("politics")).toBe("politics");
    expect(topicFor("civic")).toBe("civic");
    expect(topicFor("education")).toBe("education");
    expect(topicFor("crime")).toBe("crime");
    expect(topicFor("business")).toBe("business");
    expect(topicFor("entertainment")).toBe("entertainment");
    expect(topicFor("sports")).toBe("sports");
  });

  it("matches an exact topic key whatever the casing", () => {
    expect(topicFor("Politics")).toBe("politics");
    expect(topicFor("ENTERTAINMENT")).toBe("entertainment");
  });

  it("falls back to a keyword in a free-text category", () => {
    expect(topicFor("Lok Sabha Election 2026")).toBe("politics");
    expect(topicFor("School exams")).toBe("education");
    expect(topicFor("Police investigation")).toBe("crime");
    expect(topicFor("Markets and trade")).toBe("business");
    expect(topicFor("Bollywood film release")).toBe("entertainment");
    expect(topicFor("Cricket")).toBe("sports");
    expect(topicFor("Road Infrastructure")).toBe("civic");
  });

  it("matches a keyword only at the start of a word", () => {
    expect(topicFor("transport")).toBe("civic");
    expect(topicFor("Public Transport")).toBe("civic");
    expect(topicFor("e-sports")).toBe("sports");
  });

  it("falls back to civic for anything it does not recognise", () => {
    expect(topicFor("National")).toBe("civic");
    expect(topicFor("")).toBe("civic");
  });
});

describe("fetchSharedStory", () => {
  const ID = "00000000-0000-0000-0000-000000000001";
  const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;

  function respond(status: number, body: object = {}) {
    fetchMock.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body } as Response);
  }

  beforeEach(() => {
    global.fetch = fetchMock as typeof fetch;
  });

  afterEach(() => {
    fetchMock.mockReset();
    jest.restoreAllMocks();
  });

  it("fetches the Story by id, uncached", async () => {
    respond(200, apiStory({ id: ID, category: "politics", tier: "national" }));

    const story = await fetchSharedStory(ID);

    expect(story?.headline).toBe("Parliament passes data bill");
    expect(String(fetchMock.mock.calls[0][0])).toMatch(new RegExp(`/stories/${ID}$`));
    expect(fetchMock.mock.calls[0][1]).toEqual({ cache: "no-store" });
  });

  it("opens an old untiered Story", async () => {
    respond(200, apiStory({ id: ID, category: "transport", tier: null, created_at: "2025-01-01T00:00:00Z" }));

    expect((await fetchSharedStory(ID))?.topic).toBe("civic");
  });

  it.each(["entertainment", "sports", "Cricket"])("never opens a %s Story", async (category) => {
    respond(200, apiStory({ id: ID, category }));

    expect(await fetchSharedStory(ID)).toBeNull();
  });

  it("never opens an unpublished Story", async () => {
    respond(200, apiStory({ id: ID, status: "draft" }));

    expect(await fetchSharedStory(ID)).toBeNull();
  });

  it.each(["not-a-uuid", "../feed/guest", `${ID}/x`, ""])("is null for the malformed id %p without calling the API", async (id) => {
    expect(await fetchSharedStory(id)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is null, quietly, for an unknown or unpublished id", async () => {
    const error = jest.spyOn(logger, "error").mockImplementation(() => {});
    respond(404);

    expect(await fetchSharedStory(ID)).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    ["fails", () => respond(503)],
    ["is unreachable", () => fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"))],
  ])("is null, and logs, when the API %s", async (_, arrange) => {
    const error = jest.spyOn(logger, "error").mockImplementation(() => {});
    arrange();

    expect(await fetchSharedStory(ID)).toBeNull();
    expect(error).toHaveBeenCalled();
  });
});

describe("firstSentence", () => {
  it.each([
    ["The Lok Sabha passed the bill. It now goes to the Rajya Sabha.", "The Lok Sabha passed the bill."],
    ["Was it passed? Yes.", "Was it passed?"],
    ["Police said \u201cthe suspect fled.\u201d The search continues.", "Police said \u201cthe suspect fled.\u201d"],
    ["Fares rose to Rs.50 today. More later.", "Fares rose to Rs.50 today."],
    ["  No full stop here  ", "No full stop here"],
  ])("takes the first sentence of %p", (text, expected) => {
    expect(firstSentence(text)).toBe(expected);
  });
});
