import { GUEST_DECK_SIZE } from "@/constants/stories";

export const GUEST_COOKIE = "saransh_guest";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function istDay(now: Date): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function readGuestCookie(value: string | undefined, now = new Date()): string[] {
  if (!value) return [];
  try {
    const data = JSON.parse(decodeURIComponent(value)) as { day?: unknown; ids?: unknown };
    if (data.day !== istDay(now) || !Array.isArray(data.ids)) return [];
    return Array.from(new Set(data.ids.filter((id): id is string => typeof id === "string" && UUID.test(id)).map((id) => id.toLowerCase())))
      .slice(0, GUEST_DECK_SIZE);
  } catch {
    return [];
  }
}

export function clearGuestCookie(): void {
  document.cookie = `${GUEST_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function recordGuestStory(id: string, now = new Date()): void {
  if (!UUID.test(id)) return;
  const value = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${GUEST_COOKIE}=`))
    ?.slice(GUEST_COOKIE.length + 1);
  const ids = readGuestCookie(value, now);
  const normalized = id.toLowerCase();
  if (!ids.includes(normalized) && ids.length < GUEST_DECK_SIZE) ids.push(normalized);
  const data = encodeURIComponent(JSON.stringify({ day: istDay(now), ids }));
  document.cookie = `${GUEST_COOKIE}=${data}; Path=/; Max-Age=86400; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}
