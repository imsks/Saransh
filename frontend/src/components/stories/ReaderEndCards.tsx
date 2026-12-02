"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/ui";
import { DAILY_CARDS, EDITION_SIZES, type ReaderDeckState } from "@/lib/deck";

import EndCard from "./EndCard";

/** While the server still says "wait" (clocks differ), ask again this often. */
const RETRY_MS = 15_000;

const checkIcon = (
  <span className="flex size-[52px] items-center justify-center rounded-full bg-ink text-paper">
    <Icon size={26} strokeWidth={2.4}>
      <path d="M20 6 9 17l-5-5" />
    </Icon>
  </span>
);

function formatLeft(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(seconds / 60) % 60).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 3600)}:${mm}:${ss}`;
}

/** h:mm:ss until `until`; calls `onDone` when it reaches zero. */
export function Countdown({ until, onDone }: { until: string; onDone: () => void }) {
  const [left, setLeft] = useState(() => Date.parse(until) - Date.now());
  const asked = useRef(0);

  useEffect(() => {
    const tick = () => {
      const ms = Date.parse(until) - Date.now();
      setLeft(ms);
      if (ms <= 0 && Date.now() - asked.current >= RETRY_MS) {
        asked.current = Date.now();
        onDone();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [until, onDone]);

  return (
    // The server renders its own clock's value; the client's replaces it at once.
    <span suppressHydrationWarning>{formatLeft(left)}</span>
  );
}

function Box({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="w-full rounded-[14px] border-[1.5px] border-line bg-card px-4 py-3.5">
      <p className="text-[12.5px] font-bold text-muted">{label}</p>
      <p className="mt-0.5 text-[38px] font-extrabold leading-[1.2] tracking-[-0.02em] text-ink tabular-nums">
        {children}
      </p>
    </div>
  );
}

/** One bar per Edition, filled by what was read today. The footer line says it in words. */
export function EditionBars({ readToday }: { readToday: number }) {
  let start = 0;
  return (
    <div className="flex w-full gap-1.5" aria-hidden data-edition-bars="">
      {EDITION_SIZES.map((size, i) => {
        const fill = Math.min(1, Math.max(0, (readToday - start) / size));
        start += size;
        return (
          // Widths 1.5 : 1.5 : 1 : 1, as the Editions' sizes.
          <div key={i} className="min-w-0" style={{ flexGrow: size }}>
            <div className="h-1.5 overflow-hidden rounded-full bg-line-heavy">
              <div data-fill={fill} className="h-full rounded-full bg-red" style={{ width: `${fill * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[11.5px] font-semibold text-muted">{size}</p>
          </div>
        );
      })}
    </div>
  );
}

function Today({ readToday }: { readToday: number }) {
  return (
    <div className="w-full">
      <EditionBars readToday={readToday} />
      <p className="mt-2.5 text-[12.5px] font-semibold text-muted">
        Today: {readToday} of {DAILY_CARDS} stories
      </p>
    </div>
  );
}

const editionStart = (edition: number) =>
  EDITION_SIZES.slice(0, edition - 1).reduce((sum, size) => sum + size, 0);

/** The end card for a deck that has stopped, or `undefined` while reading. */
export function readerEndCard(deck: ReaderDeckState, onReopen: () => void) {
  switch (deck.status) {
    case "caught_up":
      return (
        <EndCard
          icon={checkIcon}
          headline="You're all caught up"
          body="No more stories right now. New ones arrive through the day."
        >
          <Box label={`Edition ${deck.edition} so far`}>
            {deck.readToday - editionStart(deck.edition)} of {deck.editionSize}
          </Box>
          <Today readToday={deck.readToday} />
        </EndCard>
      );
    case "edition_done":
      return (
        <EndCard icon={checkIcon} headline="You're done for now">
          <Box label="Next edition in">
            {deck.opensAt && <Countdown until={deck.opensAt} onDone={onReopen} />}
          </Box>
          <Today readToday={deck.readToday} />
        </EndCard>
      );
    case "day_done":
      return (
        <EndCard icon={checkIcon} headline="That's all for today" body="You've read all four editions.">
          <Box label="New stories in">
            {deck.opensAt && <Countdown until={deck.opensAt} onDone={onReopen} />}
          </Box>
          <Today readToday={deck.readToday} />
        </EndCard>
      );
    default:
      return undefined;
  }
}
