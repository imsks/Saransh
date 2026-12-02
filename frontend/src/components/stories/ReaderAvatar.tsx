/** The reader's initial in the deck header. Does nothing in round 1. */
export default function ReaderAvatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";

  return (
    <span
      role="img"
      aria-label={name.trim() || "Your account"}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line bg-card font-sans text-[16px] font-bold text-ink"
    >
      {initial}
    </span>
  );
}
