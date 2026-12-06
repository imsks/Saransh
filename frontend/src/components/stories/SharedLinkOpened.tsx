"use client";

import { useEffect } from "react";

import { track } from "@/lib/analytics";

/** Records that a shared link was opened; renders nothing. */
export default function SharedLinkOpened({ available }: { available: boolean }) {
  useEffect(() => {
    track("shared_link_opened", { story_available: available });
  }, [available]);

  return null;
}
