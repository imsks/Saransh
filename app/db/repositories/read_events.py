from collections.abc import Sequence
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.composer import DAILY_CARDS, edition_progress
from app.db.models import STATUS_PUBLISHED, ReadEvent, Story


def list_read_stories(db: Session, user_id: str, *, day: date) -> List[Story]:
    """The Stories shown to this reader on `day`, oldest first."""
    return (
        db.query(Story)
        .join(ReadEvent, ReadEvent.story_id == Story.id)
        .filter(ReadEvent.user_id == user_id, ReadEvent.ist_day == day)
        .order_by(ReadEvent.shown_at, ReadEvent.id)
        .all()
    )


def count_read(db: Session, user_id: str, *, day: date) -> int:
    return (
        db.query(ReadEvent)
        .filter(ReadEvent.user_id == user_id, ReadEvent.ist_day == day)
        .count()
    )


def edition_last_shown_at(
    db: Session, user_id: str, *, day: date, edition: int
) -> Optional[datetime]:
    """When the last card of `edition` was shown on `day`, or `None` if none was."""
    shown_at = (
        db.query(func.max(ReadEvent.shown_at))
        .filter(
            ReadEvent.user_id == user_id,
            ReadEvent.ist_day == day,
            ReadEvent.edition == edition,
        )
        .scalar()
    )
    # SQLite hands back naive datetimes; stored values are UTC.
    if shown_at is not None and shown_at.tzinfo is None:
        shown_at = shown_at.replace(tzinfo=timezone.utc)
    return shown_at


def record_read(
    db: Session,
    user_id: str,
    story_ids: Sequence[UUID],
    *,
    shown_at: datetime,
    day: date,
) -> int:
    """Record, in the order given, each published Story this reader has not been
    shown before, up to the day's limit; return how many they have read on `day`.
    Does not commit.
    """
    published = {
        row.id
        for row in db.query(Story.id).filter(
            Story.id.in_(story_ids), Story.status == STATUS_PUBLISHED
        )
    }
    recorded = {
        row.story_id
        for row in db.query(ReadEvent.story_id).filter(
            ReadEvent.user_id == user_id, ReadEvent.story_id.in_(story_ids)
        )
    }
    read_today = count_read(db, user_id, day=day)
    fresh = [i for i in dict.fromkeys(story_ids) if i in published - recorded]
    fresh = fresh[: max(0, DAILY_CARDS - read_today)]
    for offset, story_id in enumerate(fresh):
        edition, _, _ = edition_progress(read_today + offset)
        db.add(
            ReadEvent(
                user_id=user_id,
                story_id=story_id,
                edition=edition,
                # A microsecond apart, so one batch keeps its reading order.
                shown_at=shown_at + timedelta(microseconds=offset),
                ist_day=day,
            )
        )
    return read_today + len(fresh)
