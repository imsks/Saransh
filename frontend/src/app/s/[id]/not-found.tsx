import AppMark from "@/components/splash/AppMark";
import EndCard from "@/components/stories/EndCard";
import SharedScreen, { STORY_UNAVAILABLE } from "@/components/stories/SharedScreen";
import { getReader } from "@/lib/reader";

/** A missing, malformed, unpublished or coming-soon Story: a 404 that still leads to today's deck. */
export default async function SharedStoryNotFound() {
  const reader = await getReader();

  return (
    <SharedScreen reader={reader} available={false}>
      <EndCard
        icon={<AppMark small />}
        headline={STORY_UNAVAILABLE}
        body="It may have been removed, or the link may be incomplete."
      />
    </SharedScreen>
  );
}
