"use client";

import { useSyncExternalStore } from "react";

import { buttonClass } from "@/components/ui";
import { track } from "@/lib/analytics";
import { installState, promptInstall, subscribeInstall, type InstallState } from "@/lib/pwa";

const onServer = (): InstallState => "none";

export type InstallLocation = "hero" | "guest_end" | "day_done";

/** Offers to install Saransh; renders nothing once installed or where it cannot be. */
export default function InstallAppButton({ location }: { location: InstallLocation }) {
  const state = useSyncExternalStore(subscribeInstall, installState, onServer);

  if (state === "none") return null;

  if (state === "ios") {
    return (
      <p className="text-[12.5px] leading-[1.6] text-muted">
        Get the app: tap Share, then Add to Home Screen.
      </p>
    );
  }

  return (
    <button
      type="button"
      className={buttonClass({ variant: "secondary", fullWidth: true })}
      onClick={() => {
        track("install_clicked", { location });
        void promptInstall();
      }}
    >
      Install the app
    </button>
  );
}
