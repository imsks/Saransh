"""The reading day: India Standard Time, whatever timezone the server runs in."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Literal, Optional

from app.composer import DAILY_CARDS, EDITION_SIZES, edition_progress

# India has no daylight saving, so a fixed offset needs no timezone database.
IST = timezone(timedelta(hours=5, minutes=30), "IST")
EDITION_WAIT = timedelta(hours=4)


def ist_day(moment: datetime) -> date:
    """The IST calendar day of an aware `moment`."""
    return moment.astimezone(IST).date()


def next_midnight(moment: datetime) -> datetime:
    """When the IST day of `moment` ends."""
    return datetime.combine(ist_day(moment) + timedelta(days=1), time(), IST)


@dataclass(frozen=True)
class EditionClock:
    state: Literal["reading", "edition_done", "day_done"]
    edition: int
    size: int
    read_in_edition: int
    # `next_opens_at` for edition_done, `resets_at` for day_done.
    opens_at: Optional[datetime] = None


def edition_clock(
    read_today: int, previous_ended_at: Optional[datetime], now: datetime
) -> EditionClock:
    """Where today's reading stands. An Edition ends only when full; the next opens
    `EDITION_WAIT` after its last card, and midnight IST starts a new day.

    `previous_ended_at` is when the Edition before the current one got its last
    card. Cards recorded during the wait, say from a stale tab, do not end it.
    """
    resets_at = next_midnight(now)
    if read_today >= DAILY_CARDS:
        size = EDITION_SIZES[-1]
        return EditionClock("day_done", len(EDITION_SIZES), size, size, resets_at)

    edition, size, read_in_edition = edition_progress(read_today)
    if edition > 1 and previous_ended_at is not None:
        opens_at = min(previous_ended_at + EDITION_WAIT, resets_at)
        if now < opens_at:
            done = EDITION_SIZES[edition - 2]
            return EditionClock("edition_done", edition - 1, done, done, opens_at)
    return EditionClock("reading", edition, size, read_in_edition)
