"use client";

import type { AnchorHTMLAttributes } from "react";

import { ExternalLink } from "@/components/ui";
import type { Story } from "@/constants/stories";
import { track } from "@/lib/analytics";

/** The link to a story's original. */
export default function SourceLink({
  story,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { story: Story }) {
  return (
    <ExternalLink
      {...props}
      onClick={() =>
        track("source_clicked", {
          story_id: story.id,
          source: story.source,
          tier: story.tier,
          topic: story.topic,
        })
      }
    />
  );
}
