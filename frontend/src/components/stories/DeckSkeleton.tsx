import { Bone, cardClass, cx } from "@/components/ui";

import DeckFrame from "./DeckFrame";
import DeckTitle from "./DeckTitle";

/**
 * The deck's shape while today's stories load. On a page load it appears only after
 * 300ms; a retry the reader asked for shows it at once.
 */
export default function DeckSkeleton({ immediate = false }: { immediate?: boolean }) {
  return (
    <div className={cx("flex min-h-0 flex-1 flex-col", !immediate && "reveal-late")}>
      <p role="status" className="sr-only">
        Loading today&apos;s stories
      </p>
      <DeckFrame title={<DeckTitle />} hint="Loading…">
        <div className={cx(cardClass({ variant: "elevated", padding: "none" }), "flex h-full flex-col overflow-hidden")}>
          <Bone className="aspect-[1.91/1] shrink-0 rounded-none compact:aspect-[3/1]" />
          <div className="flex flex-1 flex-col gap-3 px-[18px] py-4">
            <Bone className="h-3 w-[34%]" />
            <Bone className="h-[22px] w-[92%]" />
            <Bone className="h-[22px] w-[70%]" />
            <div className="h-1" />
            <Bone className="h-[13px] w-full" />
            <Bone className="h-[13px] w-full" />
            <Bone className="h-[13px] w-[86%]" />
            <Bone className="h-[13px] w-[60%]" />
            <div className="flex-1" />
            <div className="flex min-h-11 items-center gap-2">
              <Bone className="h-3 w-[32%]" />
              <Bone className="h-3 w-[22%]" />
            </div>
          </div>
        </div>
      </DeckFrame>
    </div>
  );
}
