import { OFFICIAL_SOURCE_DOMAINS, OFFICIAL_SOURCE_LABELS } from "@/constants/sources";
import { COMING_SOON_TOPICS, TOPICS, type Story, type Topic } from "@/constants/stories";
import { getApiBaseUrl } from "@/lib/api-base";
import { logger } from "@/lib/logger";

export interface ApiStory {
  id: string;
  title_en: string;
  summary_en: string;
  image_url: string;
  source_url?: string | null;
  source_label?: string | null;
  category: string;
  tier?: "national" | "state" | "international" | null;
  state?: string | null;
  status: string;
  created_at: string;
}

const TOPIC_KEYWORDS: [Topic, string[]][] = [
  ["politics", ["politic", "parliament", "election", "minister", "government"]],
  ["education", ["education", "school", "college", "university", "exam"]],
  ["crime", ["crime", "police", "court", "arrest", "fir"]],
  ["business", ["business", "economy", "market", "trade", "job", "employment"]],
  ["entertainment", ["entertainment", "film", "cinema", "music", "bollywood"]],
  ["sports", ["sport", "cricket", "football", "olympic", "match"]],
  ["civic", ["civic", "road", "transport", "health", "hospital", "infrastructure"]],
];

/**
 * An exact topic key first, then a word starting with a keyword ("transport" is
 * not "sport"); civic by default.
 */
export function topicFor(category: string): Topic {
  const lowered = category.trim().toLowerCase();

  const exact = TOPICS.find((topic) => topic === lowered);
  if (exact) return exact;

  const words = lowered.split(/[^a-z]+/);
  const match = TOPIC_KEYWORDS.find(([, keywords]) =>
    keywords.some((k) => words.some((word) => word.startsWith(k))),
  );
  return match ? match[0] : "civic";
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** A host on gov.in or nic.in (or a sub-domain, never a look-alike like gov.in.example.com), or a listed label. */
export function isOfficialSource(
  sourceUrl?: string | null,
  sourceLabel?: string | null,
): boolean {
  const host = sourceUrl ? hostOf(sourceUrl) : null;
  if (host && OFFICIAL_SOURCE_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) {
    return true;
  }
  const label = sourceLabel?.trim().toLowerCase();
  return !!label && OFFICIAL_SOURCE_LABELS.some((l) => l.toLowerCase() === label);
}

export function toStory(story: ApiStory): Story {
  return {
    id: story.id,
    tier: story.tier,
    topic: topicFor(story.category),
    imageUrl: story.image_url || undefined,
    headline: story.title_en,
    body: story.summary_en,
    source: story.source_label || undefined,
    sourceUrl: story.source_url || undefined,
    official: isOfficialSource(story.source_url, story.source_label),
    createdAt: story.created_at,
  };
}

/**
 * `null` when the API fails or can't be reached, so the page shows the deck error
 * rather than claiming there are no stories (F2 vs F3).
 */
export async function fetchGuestStories(exclude: string[] = []): Promise<Story[] | null> {
  try {
    const query = exclude.length ? `?${new URLSearchParams({ exclude: exclude.join(",") })}` : "";
    const response = await fetch(`${getApiBaseUrl({ forServer: true })}/feed/guest${query}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      logger.error({ status: response.status }, "stories.fetch_failed");
      return null;
    }
    const stories = (await response.json()) as ApiStory[];
    return stories.map(toStory);
  } catch (err) {
    logger.error({ err }, "stories.fetch_failed");
    return null;
  }
}

const STORY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The Story a shared link opens: any published one, whatever its age or Tier.
 * `null` when there is none to show: a malformed, unknown or unpublished id, an
 * Entertainment or Sports Story, or an API that can't be reached.
 */
export async function fetchSharedStory(id: string): Promise<Story | null> {
  // Checked first, so the id can never reach another API path.
  if (!STORY_ID.test(id)) return null;
  try {
    const response = await fetch(`${getApiBaseUrl({ forServer: true })}/stories/${id}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      if (response.status !== 404) logger.error({ status: response.status }, "story.fetch_failed");
      return null;
    }
    const apiStory = (await response.json()) as ApiStory;
    if (apiStory.status !== "published") return null;
    const story = toStory(apiStory);
    return COMING_SOON_TOPICS.includes(story.topic) ? null : story;
  } catch (err) {
    logger.error({ err }, "story.fetch_failed");
    return null;
  }
}

/** The Summary's first sentence, for a link preview; the whole Summary if it has no full stop. */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  return trimmed.match(/^[\s\S]+?[.!?]["'’”)]*(?=\s|$)/)?.[0] ?? trimmed;
}
