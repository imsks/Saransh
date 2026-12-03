import type { ReactNode } from "react";

import { circleButtonClass, cx } from "@/components/ui";

export const deckNavClass = "flex shrink-0 items-center justify-between gap-3 px-2 pt-1 compact:pt-0";
export const deckHintClass = "text-center font-sans text-[12.5px] font-medium text-muted";

/** The title, the counter and the progress bar above the cards. */
export function DeckStrip({
  title,
  counter,
  percent,
}: {
  title: ReactNode;
  counter?: ReactNode;
  percent: number;
}) {
  return (
    <div className="mb-4 shrink-0 compact:mb-2.5">
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        {title}
        {counter !== undefined && (
          <span aria-live="polite" className="shrink-0 font-sans text-[13px] font-semibold text-muted">
            {counter}
          </span>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line-heavy">
        <div
          data-progress=""
          className="h-full rounded-full bg-red transition-[width] duration-[240ms] ease-out motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default function DeckFrame({
  title,
  counter,
  percent = 0,
  hint,
  children,
}: {
  title: ReactNode;
  counter?: ReactNode;
  percent?: number;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("flex h-full w-full flex-col pb-[22px]", hint && "compact:pb-2.5")}>
      <DeckStrip title={title} counter={counter} percent={percent} />
      <div className={cx("min-h-0 flex-1", hint && "pb-3.5 compact:pb-2.5")}>{children}</div>
      {hint && (
        <div aria-hidden="true" className={deckNavClass}>
          <span className={cx(circleButtonClass("back"), "opacity-35")} />
          <span className={deckHintClass}>{hint}</span>
          <span className={cx(circleButtonClass("next"), "opacity-35")} />
        </div>
      )}
    </section>
  );
}
