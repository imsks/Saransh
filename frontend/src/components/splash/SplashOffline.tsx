"use client";

import { useEffect, useState } from "react";

import { BusyButton, buttonClass } from "@/components/ui";
import { track } from "@/lib/analytics";

export default function SplashOffline({ onRetry }: { onRetry: () => void }) {
  const [retrying, setRetrying] = useState(false);

  // The same screen covers a deck that failed to load while online.
  useEffect(() => track("offline_shown", { reason: navigator.onLine ? "load_failed" : "offline" }), []);

  return (
    <div
      role="alert"
      className="absolute inset-x-6 bottom-[84px] flex flex-col items-center gap-3 text-center"
    >
      <p className="font-sans text-[17px] font-bold text-ink">You&apos;re offline</p>
      <p className="font-sans text-[14px] leading-[1.55] text-muted">
        Check your internet connection and try again.
      </p>
      <BusyButton
        type="button"
        busy={retrying}
        onClick={() => {
          track("offline_retry_clicked");
          setRetrying(true);
          onRetry();
        }}
        className={buttonClass({ fullWidth: true })}
      >
        Try again
      </BusyButton>
    </div>
  );
}
