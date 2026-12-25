import type { ReactNode } from "react";

import { Icon, cardClass, cx } from "@/components/ui";

export type EndCardTone = "success" | "warning";

/** Good news is green and a network problem is amber, never red. Tokens only. */
const TONE: Record<EndCardTone, string> = {
  success: "border-green bg-green-tint text-green",
  warning: "border-amber bg-amber-tint text-amber",
};

/**
 * The round badge an end card's icon sits in: a light circle with a 1.5px border in
 * the tone's colour. The app mark is the third kind of icon and needs no badge.
 */
export function EndCardBadge({ tone, children }: { tone: EndCardTone; children: ReactNode }) {
  return (
    <span
      data-tone={tone}
      className={cx("flex size-[52px] items-center justify-center rounded-full border-[1.5px]", TONE[tone])}
    >
      <Icon size={26} strokeWidth={2.4}>
        {children}
      </Icon>
    </span>
  );
}

/** A footer line of an end card: it stays centred while the content above is left-aligned. */
export const endCardFooterClass = "w-full text-center";

/** What every end card and its skeleton share: left-aligned and vertically centred. */
export const endCardClass = cx(
  cardClass({ variant: "elevated", padding: "none" }),
  "flex h-full w-full flex-col items-start justify-center gap-4 overflow-hidden bg-tint px-6 text-left font-sans",
);

export default function EndCard({
  icon,
  headline,
  body,
  role,
  serif = false,
  children,
}: {
  icon: ReactNode;
  headline: string;
  body?: string;
  role?: "alert" | "status";
  /** A serif headline, as on the reader's end screens. */
  serif?: boolean;
  children?: ReactNode;
}) {
  // An alert or status is not an article, so a card with a role is a plain div.
  const Card = role ? "div" : "article";

  return (
    <Card role={role} className={endCardClass}>
      {icon}
      <h2 className={cx(serif ? "font-serif" : "font-sans", "text-[27px] font-bold leading-[1.3] tracking-[-0.01em] text-ink")}>{headline}</h2>
      {body && <p className="text-[15.5px] leading-[1.65] text-body">{body}</p>}
      {children}
    </Card>
  );
}
