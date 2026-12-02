"use client";

import { useCallback } from "react";

import SignInButton from "@/components/auth/SignInButton";
import AppMark from "@/components/splash/AppMark";
import { buttonClass } from "@/components/ui";
import { GUEST_DECK_SIZE, type Story } from "@/constants/stories";
import { track } from "@/lib/analytics";
import { recordGuestStory } from "@/lib/guest";

import EndCard from "./EndCard";
import SwipeDeck from "./SwipeDeck";

export default function GuestDeck({ stories, shownCount }: { stories: Story[]; shownCount: number }) {
  const reason = shownCount + stories.length >= GUEST_DECK_SIZE ? "limit" : "ran_out";
  const onStoryShown = useCallback((story: Story) => {
    if (story.id) recordGuestStory(story.id);
    track("guest_card_viewed", {
      position: shownCount + stories.indexOf(story) + 1,
      tier: story.tier,
      topic: story.topic,
    });
  }, [shownCount, stories]);
  const onEndShown = useCallback(() => {
    track("guest_end_shown", { cards_seen: shownCount + stories.length, reason });
  }, [shownCount, stories.length, reason]);

  return (
    <SwipeDeck
      stories={stories}
      title={<h1 className="font-sans text-[13px] font-semibold text-muted">Today&apos;s edition</h1>}
      total={GUEST_DECK_SIZE}
      initialCount={shownCount}
      onStoryShown={onStoryShown}
      onEndShown={onEndShown}
      endCard={
        <EndCard
          icon={<AppMark small />}
          headline="Want to stay updated with what's happening?"
          body="Sign in and never miss latest news"
        >
          <SignInButton location="guest_end" className={`${buttonClass({ fullWidth: true })} mt-1.5`} />
          <p className="text-[12.5px] text-muted">
            {reason === "limit" ? "That's today's 6 guest stories." : "That's all the news for now."}
          </p>
        </EndCard>
      }
    />
  );
}
