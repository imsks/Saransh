
/**
 * The favicon artwork. Splash size by default; `small` for end cards; `header` is the
 * 28px mark before the wordmark in every app header. Always hidden from screen readers.
 */
export default function AppMark({ small = false, header = false }: { small?: boolean; header?: boolean }) {
  const compact = small || header;
  const box = header ? 17 : small ? 35 : 69;
  const className = header
    ? "inline-flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-ink"
    : small
      ? "inline-flex size-14 items-center justify-center rounded-[15px] bg-ink"
      : "splash-icon inline-flex size-[112px] items-center justify-center rounded-[29px] bg-ink";
  return (
    <span aria-hidden="true" data-testid="app-mark" className={className}>
      <svg viewBox="0 0 100 100" width={box} height={box} fill="none" focusable="false">
        <g className={compact ? undefined : "splash-lines"} stroke="var(--paper)" strokeWidth={11} strokeLinecap="round">
          <path d="M10 22H90" />
          <path d="M10 48H84" />
          <path d="M10 74H44" />
        </g>
        <circle className={compact ? undefined : "splash-dot"} cx={72} cy={74} r={10} fill="var(--red)" />
      </svg>
    </span>
  );
}
