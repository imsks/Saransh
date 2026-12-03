"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import DeckErrorCard from "./DeckErrorCard";
import DeckFrame from "./DeckFrame";
import DeckSkeleton from "./DeckSkeleton";
import DeckTitle from "./DeckTitle";

/** How long the skeleton shows before the error card, so a fast failure doesn't flicker. */
export const ERROR_SKELETON_MS = 3000;

/**
 * The whole deck failed to load. The skeleton shows first, on the page load and on
 * each Try again, then this card again if the request still fails.
 */
export default function DeckError() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [holding, setHolding] = useState(true);

  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => setHolding(false), ERROR_SKELETON_MS);
    return () => clearTimeout(timer);
  }, [holding]);

  if (refreshing || holding) return <DeckSkeleton immediate />;

  return (
    <DeckFrame title={<DeckTitle />} hint="Swipe for the next story">
      <DeckErrorCard
        onRetry={() => {
          setHolding(true);
          startRefresh(() => router.refresh());
        }}
      />
    </DeckFrame>
  );
}
