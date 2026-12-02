import type { ReactNode } from "react";

import { cardClass, cx } from "@/components/ui";

export default function EndCard({
  icon,
  headline,
  body,
  children,
}: {
  icon: ReactNode;
  headline: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <article className={cx(cardClass({ variant: "elevated", padding: "none" }), "flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden bg-tint px-6 text-center font-sans")}>
      {icon}
      <h2 className="text-[27px] font-bold leading-[1.3] tracking-[-0.01em] text-ink">{headline}</h2>
      {body && <p className="text-[15.5px] leading-[1.65] text-body">{body}</p>}
      {children}
    </article>
  );
}
