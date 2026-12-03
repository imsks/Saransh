import { BusyButton, buttonClass } from "@/components/ui";

import EndCard, { EndCardBadge } from "./EndCard";

export default function DeckErrorCard({ busy = false, onRetry }: { busy?: boolean; onRetry: () => void }) {
  return (
    <EndCard
      role="alert"
      icon={
        <EndCardBadge>
          <path d="M2 8.8a15 15 0 0 1 20 0M5 12.6a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0" />
          <path d="m3 3 18 18" />
        </EndCardBadge>
      }
      headline="Couldn't load stories"
      body="Check your connection and try again."
    >
      <BusyButton type="button" busy={busy} onClick={onRetry} className={buttonClass({ fullWidth: true })}>
        Try again
      </BusyButton>
    </EndCard>
  );
}
