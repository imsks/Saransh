import type { Metadata } from "next";
import { notFound } from "next/navigation";

import SharedScreen, { STORY_UNAVAILABLE } from "@/components/stories/SharedScreen";
import StoryCard from "@/components/stories/StoryCard";
import { getReader } from "@/lib/reader";
import { sharedStoryPath } from "@/lib/routes";
import { defaultImage, SITE_NAME } from "@/lib/seo/site";
import { fetchSharedStory, firstSentence } from "@/lib/stories";

/** A Story can be corrected or unpublished at any time. */
export const dynamic = "force-dynamic";

interface Props {
  params: { id: string };
}

/** What a chat app shows for the link: the headline, the first sentence and the photo. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await fetchSharedStory(params.id);
  if (!story) {
    return { title: STORY_UNAVAILABLE, robots: { index: false, follow: true } };
  }

  const title = story.headline;
  const description = firstSentence(story.body);
  const image = story.imageUrl ?? defaultImage();
  const url = sharedStoryPath(params.id);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: "en_IN",
      siteName: SITE_NAME,
      url,
      title,
      description,
      images: [{ url: image, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Never touches the Guest cookie or `read_events`, so it counts toward no one's day. */
export default async function SharedStoryPage({ params }: Props) {
  const [story, reader] = await Promise.all([fetchSharedStory(params.id), getReader()]);
  if (!story) notFound();

  return (
    <SharedScreen reader={reader} available>
      <StoryCard story={story} />
    </SharedScreen>
  );
}
