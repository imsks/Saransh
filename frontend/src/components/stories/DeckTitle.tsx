import type { ReactNode } from "react";

/** The deck page's h1, left of the counter. */
export default function DeckTitle({ children = "Today's edition" }: { children?: ReactNode }) {
  return <h1 className="font-sans text-[13px] font-semibold text-muted">{children}</h1>;
}
