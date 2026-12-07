"use client";

import { useReportDeck } from "@/lib/deck-status";

/** Rendered by `/read` with its deck: it reaching the browser is the deck's response. */
export default function DeckReport({ failed }: { failed: boolean }) {
  useReportDeck(failed ? "failed" : "ready");
  return null;
}
