"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";

import { BusyButton } from "@/components/ui";
import { track } from "@/lib/analytics";
import { ROUTES } from "@/lib/routes";

interface SignInButtonProps {
  location: "navbar" | "deck_header" | "hero" | "bottom_cta" | "guest_end" | "onboarding";
  className: string;
  label?: string;
}

/**
 * Busy until the browser leaves for Google. Every sign-in returns to the deck;
 * middleware sends a User who has not completed setup on to onboarding.
 */
export default function SignInButton({
  location,
  className,
  label = "Continue with Google",
}: SignInButtonProps) {
  const [loading, setLoading] = useState(false);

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
