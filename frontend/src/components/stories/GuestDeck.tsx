"use client";

import { useCallback, useRef } from "react";

import SignInButton from "@/components/auth/SignInButton";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import AppMark from "@/components/splash/AppMark";
import { buttonClass } from "@/components/ui";
import { GUEST_DECK_SIZE, type Story } from "@/constants/stories";
import { track } from "@/lib/analytics";
import { recordGuestStory } from "@/lib/guest";

import DeckTitle from "./DeckTitle";
import EndCard, { endCardFooterClass } from "./EndCard";
import SwipeDeck from "./SwipeDeck";

export default function GuestDeck({ stories, shownCount }: { stories: Story[]; shownCount: number }) {
  const reason = shownCount + stories.length >= GUEST_DECK_SIZE ? "limit" : "ran_out";
  // The deck reports a card again on Back; each is counted once.
  const viewed = useRef(new Set<string>());
  const endViewed = useRef(false);
  const onStoryShown = useCallback((story: Story) => {
    if (story.id) recordGuestStory(story.id);
    const key = story.id ?? story.headline;
    if (viewed.current.has(key)) return;
    viewed.current.add(key);
    track("guest_card_viewed", {
      position: shownCount + stories.indexOf(story) + 1,
      tier: story.tier,
      topic: story.topic,
    });
  }, [shownCount, stories]);
  const onEndShown = useCallback(() => {
    if (endViewed.current) return;
    endViewed.current = true;
    track("guest_end_shown", { cards_seen: shownCount + stories.length, reason });
  }, [shownCount, stories.length, reason]);

  return (
    <SwipeDeck
      stories={stories}
      title={<DeckTitle />}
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
          <InstallAppButton location="guest_end" />
          <p className={`text-[12.5px] text-muted ${endCardFooterClass}`}>
            {reason === "limit"
              ? `You've read today's ${GUEST_DECK_SIZE} free stories.`
              : "That's all the news for now."}
          </p>
        </EndCard>
      }
    />
  );
}
