"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

import AppMark from "@/components/splash/AppMark";
import SplashOffline from "@/components/splash/SplashOffline";
import { cx } from "@/components/ui";
import { useDeckStatus } from "@/lib/deck-status";
import { ROUTES, isSharedStoryPath } from "@/lib/routes";
import { SITE_TAGLINE } from "@/lib/seo/site";

/** Just past the footer's rise, which ends at 1.9s. */
export const SPLASH_INTRO_MS = 2000;
export const SPLASH_FADE_MS = 300;
export const SPLASH_SLOW_MS = 8000;
/** On `/read`, if the app's JavaScript never arrives, CSS still takes the splash off. */
export const SPLASH_GIVE_UP_MS = 30_000;

type Phase = "intro" | "waiting" | "offline" | "done";

const fadeOut = (delay: number) => `splash-out ${SPLASH_FADE_MS}ms ease-out ${delay}ms forwards`;

/**
 * Plays on every fresh load. On `/read` it then stays, looping, until the deck is
 * in; anywhere else there is nothing to wait for and it leaves after the intro.
 */
export default function Splash() {
  const pathname = usePathname();
  const router = useRouter();
  // Decided on the first render only: the layout never remounts in-app.
  const [openedOn] = useState(pathname);
  const onDeck = openedOn === ROUTES.read;
  const [phase, setPhase] = useState<Phase>(isSharedStoryPath(openedOn) ? "done" : "intro");
  const [hydrated, setHydrated] = useState(false);
  const [slow, setSlow] = useState(false);
  const [retrying, startRetry] = useTransition();
  const deck = useDeckStatus();
  const ref = useRef<HTMLDivElement>(null);
  /** How long the current wait had run when this component took over. */
  const waited = useRef(0);

  // The reader left `/read` while it was still loading.
  const done = phase === "done" || (onDeck && pathname !== openedOn);
  const failed = phase === "waiting" && deck === "failed" && !retrying;
  const offline = phase === "offline" || failed;
  const leaving = onDeck && phase === "waiting" && deck === "ready";
  const awaiting = onDeck && hydrated && !done && !offline && (deck === null || retrying);

  useEffect(() => {
    if (isSharedStoryPath(openedOn)) return;

    // How far the CSS fade has run; it started at first paint, before hydration.
    const elapsed = Number(
      ref.current
        ?.getAnimations?.()
        .find((a) => (a as CSSAnimation).animationName === "splash-out")?.currentTime ?? 0,
    );
    const introLeft = Math.max(0, SPLASH_INTRO_MS - elapsed);
    waited.current = elapsed;
    setHydrated(true);

    if (onDeck && elapsed >= SPLASH_GIVE_UP_MS) {
      setPhase("done");
      return;
    }

    const intro = setTimeout(() => {
      // Elsewhere, a splash that has already faded must not come back.
      const showing = onDeck || elapsed < SPLASH_INTRO_MS;
      if (showing && !navigator.onLine) setPhase("offline");
      else if (onDeck) setPhase("waiting");
    }, introLeft);
    const end = onDeck
      ? undefined
      : setTimeout(
          () => setPhase((p) => (p === "offline" ? p : "done")),
          introLeft + SPLASH_FADE_MS,
        );

    return () => {
      clearTimeout(intro);
      clearTimeout(end);
    };
  }, [openedOn, onDeck]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setPhase("done"), SPLASH_FADE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    if (!awaiting) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), Math.max(0, SPLASH_SLOW_MS - waited.current));
    return () => clearTimeout(timer);
  }, [awaiting]);

  // A connection lost mid-load may never deliver the deck or its failure.
  useEffect(() => {
    if (!awaiting) return;
    const lost = () => setPhase("offline");
    window.addEventListener("offline", lost);
    return () => window.removeEventListener("offline", lost);
  }, [awaiting]);

  useEffect(() => {
    if (done) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [done]);

  if (done) return null;

  const retry = () => {
    // The server answered but the deck failed: ask again without replaying the intro.
    if (failed && navigator.onLine) {
      waited.current = 0;
      startRetry(() => router.refresh());
    } else {
      window.location.reload();
    }
  };

  let animation: string | undefined;
  if (!onDeck) animation = phase === "intro" ? fadeOut(SPLASH_INTRO_MS) : undefined;
  else if (!hydrated) animation = fadeOut(SPLASH_GIVE_UP_MS);
  else if (leaving) animation = fadeOut(0);

  return (
    <div
      ref={ref}
      data-testid="splash"
      className={cx("fixed inset-0 z-[1000] bg-paper", onDeck && !offline && "splash-waiting")}
      style={animation ? { animation } : undefined}
    >
      {/* Only under reduced motion, where nothing on screen moves to show progress. */}
      <p role="status" className="sr-only hidden motion-reduce:block">
        {onDeck ? "Loading today's stories" : "Loading Saransh"}
      </p>

      <div className="flex h-full flex-col items-center justify-center gap-[22px] px-[30px] text-center">
        <AppMark />
        <p className="splash-rise font-serif text-[40px] font-semibold leading-none text-ink [animation-delay:0.85s]">
          Saransh
        </p>
        <div className="relative">
          <p className="splash-rise max-w-[290px] font-sans text-[16.5px] leading-[1.6] text-body [animation-delay:1.15s]">
            {SITE_TAGLINE}
          </p>
          {/* Out of the flow, so appearing never shifts what is above it. */}
          {onDeck && (
            <p aria-live="polite" className="absolute inset-x-0 top-full mt-3 font-sans text-[13px] text-muted">
              {slow && awaiting ? "Taking longer than usual. Still trying…" : ""}
            </p>
          )}
        </div>
      </div>

      {offline && <SplashOffline onRetry={retry} />}

      <p className="splash-rise absolute inset-x-0 bottom-[34px] text-center font-sans text-[12.5px] text-muted [animation-delay:1.4s]">
        Open source · for India
      </p>
    </div>
  );
}
