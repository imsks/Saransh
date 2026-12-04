"""The signed-in reader's deck and read state.

The reader is only ever `get_current_user`; no route takes a user id.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.clock import edition_clock, ist_day
from app.composer import FEED_POOL, compose, edition_progress
from app.db.database import get_db
from app.db.models import User
from app.db.repositories import read_events as read_repo
from app.db.repositories import stories as stories_repo
from app.schemas.deck import DeckOut, ReadIn, ReadOut

router = APIRouter(tags=["Deck"])


@router.get("/me/deck", response_model=DeckOut)
def read_deck(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The rest of the reader's current Edition; `caught_up` when nothing eligible
    is left, `edition_done` while the next Edition waits, `day_done` after 50.
    """
    now = datetime.now(timezone.utc)
    day = ist_day(now)
    read_today = read_repo.list_read_stories(db, user.id, day=day)
    edition, _, _ = edition_progress(len(read_today))
    ended_at = read_repo.edition_last_shown_at(
        db, user.id, day=day, edition=edition - 1
    )
    clock = edition_clock(len(read_today), ended_at, now)
    cards: list = []
    if clock.state == "reading":
        cards = compose(
            stories_repo.list_feed_stories(db, limit=FEED_POOL, unread_by=user.id),
            state=user.state,
            topics=user.saransh_topics or [],
            read_today=read_today,
        )
    return DeckOut(
        state="caught_up" if clock.state == "reading" and not cards else clock.state,
        edition=clock.edition,
        position=clock.read_in_edition + 1,
        edition_size=clock.size,
        read_today=len(read_today),
        cards=cards,
        next_opens_at=clock.opens_at if clock.state == "edition_done" else None,
        resets_at=clock.opens_at if clock.state == "day_done" else None,
    )


@router.post("/me/read", response_model=ReadOut)
def record_read(
    payload: ReadIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Record cards shown to the reader. Repeats, unknown ids and unpublished
    Stories are ignored.
    """
    # Hold the reader's row lock through the commit so concurrent calls serialise.
    db.refresh(user, with_for_update=True)
    now = datetime.now(timezone.utc)
    read_today = read_repo.record_read(
        db, user.id, payload.story_ids, shown_at=now, day=ist_day(now)
    )
    db.commit()
    return ReadOut(read_today=read_today)
