import type { ReactNode } from "react";

import { Icon, cardClass, cx } from "@/components/ui";

/** The round ink badge an end card's icon sits in. */
export function EndCardBadge({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-[52px] items-center justify-center rounded-full bg-ink text-paper">
      <Icon size={26} strokeWidth={2.4}>
        {children}
      </Icon>
    </span>
  );
}

export default function EndCard({
  icon,
  headline,
  body,
  role,
  children,
}: {
  icon: ReactNode;
  headline: string;
  body: string;
  role?: "alert" | "status";
  children?: ReactNode;
}) {
  // An alert or status is not an article, so a card with a role is a plain div.
  const Card = role ? "div" : "article";

  return (
    <Card role={role} className={cx(cardClass({ variant: "elevated", padding: "none" }), "flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden bg-tint px-6 text-center font-sans")}>
      {icon}
      <h2 className="font-sans text-[27px] font-bold leading-[1.3] tracking-[-0.01em] text-ink">{headline}</h2>
      <p className="text-[15.5px] leading-[1.65] text-body">{body}</p>
      {children}
    </Card>
  );
}
