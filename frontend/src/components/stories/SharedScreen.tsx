import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClass } from "@/components/ui";
import { ROUTES } from "@/lib/routes";

import DeckScreen, { HeaderSignIn } from "./DeckScreen";
import DeckTitle from "./DeckTitle";
import ReaderAvatar from "./ReaderAvatar";
import SharedLinkOpened from "./SharedLinkOpened";

export const READ_TODAY = "Read today's stories";
export const STORY_UNAVAILABLE = "This story isn't available.";

/**
 * A shared link's page: the deck header, one card and the way into today's deck.
 * It counts nothing: no counter, no Guest cookie, no `read_events`.
 */
export default function SharedScreen({
  reader,
  available,
  children,
}: {
  reader: { name?: string | null } | null;
  available: boolean;
  children: ReactNode;
}) {
  return (
    <DeckScreen action={reader ? <ReaderAvatar name={reader.name ?? ""} /> : <HeaderSignIn />}>
      <SharedLinkOpened available={available} />
      <section aria-label="Shared story" className="flex h-full w-full flex-col pb-[22px] compact:pb-2.5">
        <div className="mb-4 shrink-0 compact:mb-2.5">
          <div className="px-0.5">
            <DeckTitle>Shared with you</DeckTitle>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-red" />
        </div>

        <div className="min-h-0 flex-1 pb-3.5 compact:pb-2.5">{children}</div>

        <Link href={ROUTES.read} className={buttonClass({ fullWidth: true })}>
          {READ_TODAY}
        </Link>
      </section>
    </DeckScreen>
  );
}
