import { Bone, cx } from "@/components/ui";

import { endCardClass } from "./EndCard";

/** Edition sizes as the bars' widths, so the skeleton has the card's shape. */
const BAR_GROWS = [15, 15, 10, 10];

/**
 * The shape of Edition done, Day done and Caught up while the deck state loads: icon
 * circle, headline, countdown box, edition bars. Hidden for the first 300ms so a fast
 * load never flashes it; the shimmer stops under reduced motion (see `.skeleton`).
 * Laid over the card it stands in for, so that card keeps running underneath.
 */
export default function EndCardSkeleton({ overlay = false }: { overlay?: boolean }) {
  return (
    <div className={cx("reveal-late", overlay ? "absolute inset-0" : "h-full w-full")}>
      <p role="status" className="sr-only">
        Loading your edition
      </p>
      <div data-end-skeleton="" className={endCardClass}>
        <Bone className="size-[52px] rounded-full" />
        <Bone className="h-7 w-[70%]" />
        <Bone className="h-4 w-[88%]" />
        <div className="w-full rounded-[14px] border-[1.5px] border-line bg-card px-4 py-3.5">
          <Bone className="h-3 w-[34%]" />
          <Bone className="mt-2.5 h-[38px] w-[56%] rounded-[10px]" />
        </div>
        <div className="flex w-full gap-1.5">
          {BAR_GROWS.map((grow, i) => (
            <div key={i} className="min-w-0" style={{ flexGrow: grow }}>
              <Bone className="h-1.5 rounded-full" />
            </div>
          ))}
        </div>
        <Bone className="mx-auto h-3 w-[40%]" />
      </div>
    </div>
  );
}
