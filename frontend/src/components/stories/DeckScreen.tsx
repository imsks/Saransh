import Link from "next/link";
import type { ReactNode } from "react";

import SignInButton from "@/components/auth/SignInButton";
import { buttonClass } from "@/components/ui";
import { ROUTES } from "@/lib/routes";

/** The deck header's action for a Guest. */
export function HeaderSignIn() {
  return <SignInButton location="deck_header" className={buttonClass({ size: "compact" })} label="Sign in" />;
}

/**
 * One phone-width screen with no site navbar or footer; below 704px tall the page
 * scrolls instead of the card shrinking.
 */
export default function DeckScreen({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex h-dvh min-h-[704px] w-full max-w-[430px] flex-col bg-paper">
      <header className="flex min-h-[60px] shrink-0 items-center justify-between gap-3 border-b-[1.5px] border-ink bg-paper px-4 py-2">
        <Link href={ROUTES.home} className="font-serif text-[20px] font-semibold tracking-[-0.01em] text-ink">
          Saransh
        </Link>
        {action}
      </header>

      <main className="flex min-h-0 flex-1 flex-col px-4 pt-4 compact:pt-3">{children}</main>
    </div>
  );
}
