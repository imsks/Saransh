"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { Icon, circleButtonClass, cx } from "@/components/ui";
import type { Story } from "@/constants/stories";

import StoryCard from "./StoryCard";

/** Motion */
const SWIPE_PX = 80;
const EDGE_PX = 24;
const FULL_RAISE_PX = 160;
const FLY_PX = -520;
const PARK_PX = -420;
const TILT = 22;
const SINK_PX = 14;
const SINK_SCALE = 0.94;
const SETTLE_MS = 260;

type Move = 1 | -1;

function Chevron({ direction }: { direction: "back" | "next" }) {
  return (
    <Icon size={22} strokeWidth={2.4}>
      <path d={direction === "back" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </Icon>
  );
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

const slide = (x: number) => `translateX(${x}px) rotate(${x / TILT}deg)`;
const raise = (p: number) =>
  `translateY(${SINK_PX * (1 - p)}px) scale(${SINK_SCALE + (1 - SINK_SCALE) * p})`;

/** Left drag (dx < 0) raises the next card; right drag swings the previous one in on top. */
function cardTransform(offset: number, dx: number): string {
  const p = Math.min(Math.abs(dx) / FULL_RAISE_PX, 1);
  if (offset < 0) return slide(offset === -1 && dx > 0 ? PARK_PX + dx : PARK_PX);
  if (offset === 0) return dx > 0 ? raise(1 - p) : slide(dx);
  return raise(offset === 1 && dx < 0 ? p : 0);
}

/**
 * `title` sits left of the counter: the page's h1, or a plain label in a preview.
 * `total` is what the counter and bar count towards when the deck has a fixed size.
 * `onPastEnd` makes Next on the last card ask for more; once `stories` grows (or an
 * `endCard` arrives) the deck moves on.
 */
export default function SwipeDeck({
  stories,
  title,
  total = stories.length,
  initialCount = 0,
  endCard,
  onStoryShown,
  onEndShown,
  onPastEnd,
}: {
  stories: Story[];
  title: ReactNode;
  total?: number;
  initialCount?: number;
  endCard?: ReactNode;
  onStoryShown?: (story: Story) => void;
  onEndShown?: () => void;
  onPastEnd?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  /** 0 is a spring back; null is at rest. */
  const [settling, setSettling] = useState<Move | 0 | null>(null);
  const drag = useRef<{ id: number; startX: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  /** The reader moved past the last card and is waiting for what comes after it. */
  const waiting = useRef(false);

  const last = stories.length - (endCard ? 0 : 1);
  const atEnd = !!endCard && index === stories.length;
  const count = Math.min(total, initialCount + Math.min(index + 1, stories.length));
  const canMove = (move: Move) => (move === 1 ? index < last : index > 0);
  const asksForMore = (move: Move) => move === 1 && index === last && !!onPastEnd;

  const go = (move: Move) => {
    if (settling !== null) return;
    waiting.current = asksForMore(move);
    if (waiting.current) onPastEnd?.();
    if (!canMove(move)) return;
    if (prefersReducedMotion()) {
      setIndex(index + move);
      return;
    }
    setDx(move === 1 ? FLY_PX : -PARK_PX);
    setSettling(move);
  };

  useEffect(() => {
    if (!waiting.current || settling !== null || index >= last) return;
    waiting.current = false;
    go(1);
    // Only the arrival of what was asked for moves the deck; `go` is new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, settling]);

  useEffect(() => {
    if (atEnd) onEndShown?.();
    else if (stories[index]) onStoryShown?.(stories[index]);
  }, [atEnd, index, onEndShown, onStoryShown, stories]);

  useEffect(() => {
    if (settling === null) return;
    const timer = setTimeout(() => {
      setIndex((i) => i + settling);
      setDx(0);
      setSettling(null);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settling]);

  if (stories.length === 0 && !endCard) return null;

  const springBack = () => {
    if (dx === 0) return;
    setDx(0);
    setSettling(0);
  };

  const release = (distance: number) => {
    const move: Move = distance < 0 ? 1 : -1;
    const far = Math.abs(distance) >= SWIPE_PX;
    if (far && canMove(move)) go(move);
    else {
      // Ask before springing back: `go` ignores calls while a card is settling.
      if (far && asksForMore(move)) go(move);
      springBack();
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (settling !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
    const { left, right } = e.currentTarget.getBoundingClientRect();
    if (e.clientX - left < EDGE_PX || right - e.clientX < EDGE_PX) return;
    if (!(e.target instanceof Element && e.target.closest("a, button, input, select, textarea"))) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    drag.current = { id: e.pointerId, startX: e.clientX, moved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const distance = e.clientX - d.startX;
    if (Math.abs(distance) > 4) d.moved = true;
    if (prefersReducedMotion()) return;
    const move: Move = distance < 0 ? 1 : -1;
    setDx(canMove(move) || asksForMore(move) ? distance : 0);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    suppressClick.current = d.moved;
    release(e.clientX - d.startX);
  };

  const onPointerCancel = () => {
    drag.current = null;
    springBack();
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Stories"
      className={cx("flex h-full w-full flex-col pb-[22px]", !atEnd && "compact:pb-2.5")}
    >
      <div className="mb-4 shrink-0 compact:mb-2.5">
        <div className="flex items-baseline justify-between gap-3 px-0.5">
          {title}
          <span aria-live="polite" className="shrink-0 font-sans text-[13px] font-semibold text-muted">
            {count} / {total}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line-heavy">
          <div
            data-progress=""
            className="h-full rounded-full bg-red transition-[width] duration-[240ms] ease-out motion-reduce:transition-none"
            style={{ width: `${total ? (count / total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* The clip reaches 16px (the gutter) past the cards so their shadow is not cut.
          The card underneath scales from its centre, so it stays hidden behind the top card
          and the space below the card is a clean gap above the circles. */}
      <div className="relative -mx-4 min-h-0 flex-1 overflow-x-clip">
        {[...stories, ...(endCard ? [null] : [])].map((story, i) => {
          const offset = i - index;
          const isTop = offset === 0;
          const style: CSSProperties = {
            transform: cardTransform(offset, dx),
            transition: settling !== null ? `transform ${SETTLE_MS}ms ease-out` : undefined,
            // A wide card parked at -420px still pokes in, so it shows only while swinging back.
            visibility: offset === 0 || offset === 1 || (offset === -1 && dx > 0) ? undefined : "hidden",
            zIndex: offset < 0 ? 3 : isTop ? 2 : 1,
          };
          return (
            <div
              key={story?.id ?? i}
              aria-hidden={!isTop || undefined}
              // React 18 has no `inert` prop type; it passes the attribute through.
              {...(!isTop && ({ inert: "" } as object))}
              data-deck-card={offset}
              style={style}
              className={cx(
                "absolute inset-x-4 top-0 select-none",
                story ? "bottom-3.5 compact:bottom-2.5" : atEnd ? "bottom-0" : "bottom-3.5 compact:bottom-2.5",
                isTop ? "touch-pan-y" : "pointer-events-none",
              )}
              {...(isTop && {
                onPointerDown,
                onPointerMove,
                onPointerUp,
                onPointerCancel,
                // A drag that ends on the source link must not open it.
                onClickCapture: (e: MouseEvent) => {
                  if (!suppressClick.current) return;
                  suppressClick.current = false;
                  e.preventDefault();
                  e.stopPropagation();
                },
              })}
            >
              {story ? <StoryCard story={story} /> : (
                <>
                  {endCard}
                  {index > 0 && (
                    <button
                      type="button"
                      onClick={() => go(-1)}
                      aria-label="Previous story"
                      className={cx(circleButtonClass("back"), "absolute left-4 top-4 size-11")}
                    >
                      <Chevron direction="back" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {!atEnd && <div className="flex shrink-0 items-center justify-between gap-3 px-2 pt-1 compact:pt-0">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={index === 0}
          aria-label="Previous story"
          className={circleButtonClass("back")}
        >
          <Chevron direction="back" />
        </button>
        <span className="text-center font-sans text-[12.5px] font-medium text-muted">Swipe for the next story</span>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={!canMove(1) && !asksForMore(1)}
          aria-label="Next story"
          className={circleButtonClass("next")}
        >
          <Chevron direction="next" />
        </button>
      </div>}
    </section>
  );
}
