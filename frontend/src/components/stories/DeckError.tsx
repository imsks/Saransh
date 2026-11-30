"use client";

import { useState } from "react";

import { BusyButton, buttonClass } from "@/components/ui";

/** Shown when the deck can't load; Try again reloads the page (F2). */
export default function DeckError() {
  const [retrying, setRetrying] = useState(false);

  return (
    <div role="alert" className="mt-4 flex flex-col gap-3">
      <p className="font-sans text-[17px] font-bold text-ink">Couldn&apos;t load stories</p>
      <p className="font-sans text-[14px] leading-[1.55] text-muted">
        Check your connection and try again. Stories you&apos;ve read are still counted.
      </p>
      <BusyButton
        type="button"
        busy={retrying}
        onClick={() => {
          setRetrying(true);
          window.location.reload();
        }}
        className={buttonClass({ fullWidth: true })}
      >
        Try again
      </BusyButton>
    </div>
  );
}
