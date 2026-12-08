import { afterEach, describe, expect, it } from "@jest/globals";

import { clearGuestCookie, readGuestCookie, recordGuestStory } from "@/lib/guest";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const beforeMidnight = new Date("2026-11-29T18:29:00Z");
const afterMidnight = new Date("2026-11-29T18:31:00Z");

function value() {
  return document.cookie.split("; ").find((part) => part.startsWith("saransh_guest="))?.split("=")[1];
}

afterEach(() => {
  document.cookie = "saransh_guest=; Path=/; Max-Age=0";
});

describe("guest cookie", () => {
  it("records unique shown ids and resets at IST midnight", () => {
    recordGuestStory(id(1), beforeMidnight);
    recordGuestStory(id(1), beforeMidnight);
    recordGuestStory(id(2), beforeMidnight);
    expect(readGuestCookie(value(), beforeMidnight)).toEqual([id(1), id(2)]);
    expect(readGuestCookie(value(), afterMidnight)).toEqual([]);
    recordGuestStory(id(3), afterMidnight);
    expect(readGuestCookie(value(), afterMidnight)).toEqual([id(3)]);
  });

  it("clears the cookie", () => {
    recordGuestStory(id(1));
    expect(value()).toBeDefined();
    clearGuestCookie();
    expect(value()).toBeUndefined();
  });

  it("ignores malformed data and limits validated unique IDs", () => {
    expect(readGuestCookie("%", beforeMidnight)).toEqual([]);
    expect(readGuestCookie(JSON.stringify({ day: "2026-11-29", ids: "bad" }), beforeMidnight)).toEqual([]);
    const ids = [id(1), id(1), "invalid", ...Array.from({ length: 7 }, (_, i) => id(i + 2))];
    expect(readGuestCookie(JSON.stringify({ day: "2026-11-29", ids }), beforeMidnight)).toEqual(
      Array.from({ length: 6 }, (_, i) => id(i + 1)),
    );
  });
});
