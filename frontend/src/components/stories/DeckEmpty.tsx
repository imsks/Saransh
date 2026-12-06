import AppMark from "@/components/splash/AppMark";

import DeckFrame from "./DeckFrame";
import DeckTitle from "./DeckTitle";
import EndCard from "./EndCard";

/** No stories at all yet today, for a guest or a reader. */
export default function DeckEmpty() {
  return (
    <DeckFrame title={<DeckTitle />} counter="0 stories">
      <EndCard
        role="status"
        icon={<AppMark small />}
        headline="No stories to show yet"
        body="New stories come in through the day. Check back in a little while."
      />
    </DeckFrame>
  );
}
