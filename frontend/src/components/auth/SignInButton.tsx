"use client";

import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";

import { BusyButton } from "@/components/ui";
import { track } from "@/lib/analytics";
import { ROUTES } from "@/lib/routes";

interface SignInButtonProps {
  location: "navbar" | "deck_header" | "hero" | "bottom_cta" | "guest_end";
  className: string;
  label?: string;
}

/**
 * Busy from the tap until the browser leaves for Google. If the reader comes back
 * without signing in (the back button restores the page from the browser's cache,
 * or they close Google's tab), the page is the same one with the spinner still on,
 * so it clears when the page is restored or becomes visible again.
 * Every sign-in returns to the deck.
 */
export default function SignInButton({
  location,
  className,
  label = "Continue with Google",
}: SignInButtonProps) {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLoading(false);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") setLoading(false);
    };
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <BusyButton
      type="button"
      busy={loading}
      className={className}
      onClick={() => {
        setLoading(true);
        track("sign_in_clicked", { location });
        void signIn("google", { callbackUrl: ROUTES.read });
      }}
    >
      {label}
    </BusyButton>
  );
}
