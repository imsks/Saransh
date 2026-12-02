"""The reading day: India Standard Time, whatever timezone the server runs in."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

# India has no daylight saving, so a fixed offset needs no timezone database.
IST = timezone(timedelta(hours=5, minutes=30), "IST")


def ist_day(moment: datetime) -> date:
    """The IST calendar day of an aware `moment`."""
    return moment.astimezone(IST).date()
