"use client";

import { useEffect, useState } from "react";

import { Icon, cx, focusRingClass, pressTransitionClass } from "@/components/ui";
import { track } from "@/lib/analytics";
import { sharedStoryPath } from "@/lib/routes";

export const LINK_COPIED_MS = 2000;

/**
 * The phone's share sheet with the headline and the Story's `/s/{id}` link. Where
 * there is no sheet, or it fails, the link is copied instead; cancelling does nothing.
 */
export default function ShareButton({ id, headline }: { id: string; headline: string }) {
  /** When the link was last copied, so a second copy restarts the 2 seconds. */
  const [copiedAt, setCopiedAt] = useState<number | null>(null);

  useEffect(() => {
    if (copiedAt === null) return;
    const timer = setTimeout(() => setCopiedAt(null), LINK_COPIED_MS);
    return () => clearTimeout(timer);
  }, [copiedAt]);

  const share = async () => {
    const url = new URL(sharedStoryPath(id), window.location.origin).href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: headline, url });
        track("share_clicked", { method: "sheet" });
        return;
      } catch (err) {
        if ((err as Error | null)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      track("share_clicked", { method: "copy" });
      setCopiedAt(Date.now());
    } catch {
      // No clipboard either: nothing more to offer.
    }
  };

  const copied = copiedAt !== null;

  return (
    <div className="relative -my-[9px] -mr-2.5 shrink-0">
      <button
        type="button"
        aria-label="Share this story"
        onClick={() => void share()}
        className={cx(
          "flex size-11 items-center justify-center rounded-xl text-ink hover:bg-tint active:bg-tint motion-safe:active:scale-90",
          pressTransitionClass,
          focusRingClass,
        )}
      >
        <Icon size={18}>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
        </Icon>
      </button>
      <span
        role="status"
        className={
          copied
            ? "absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 font-sans text-[12.5px] font-semibold text-paper"
            : "sr-only"
        }
      >
        {copied ? "Link copied" : ""}
      </span>
    </div>
  );
}
