
export default function AppMark({ small = false }: { small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-testid="app-mark"
      className={small
        ? "inline-flex size-14 items-center justify-center rounded-[15px] bg-ink"
        : "splash-icon inline-flex size-[112px] items-center justify-center rounded-[29px] bg-ink"}
    >
      <svg viewBox="0 0 100 100" width={small ? 35 : 69} height={small ? 35 : 69} fill="none" focusable="false">
        <g className={small ? undefined : "splash-lines"} stroke="var(--paper)" strokeWidth={11} strokeLinecap="round">
          <path d="M10 22H90" />
          <path d="M10 48H84" />
          <path d="M10 74H44" />
        </g>
        <circle className={small ? undefined : "splash-dot"} cx={72} cy={74} r={10} fill="var(--red)" />
      </svg>
    </span>
  );
}
