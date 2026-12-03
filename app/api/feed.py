from datetime import datetime, timezone
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.composer import ELIGIBLE_FOR, guest_cards
from app.db.database import get_db
from app.db.repositories import stories as stories_repo
from app.schemas.stories import StoryOut

router = APIRouter(tags=["Feed"])


def _story_ids(values: List[str]) -> set[UUID]:
    """Ids from `?exclude=a,b` (or repeated `exclude`); 422 on anything else."""
    try:
        return {
            UUID(part.strip())
            for value in values
            for part in value.split(",")
            if part.strip()
        }
    except ValueError as exc:
        raise HTTPException(
            status_code=422, detail="exclude must be a list of story ids"
        ) from exc


@router.get("/feed/guest", response_model=List[StoryOut])
def guest_feed(
    exclude: List[str] = Query(
        [], description="Story ids already shown, comma-separated"
    ),
    db: Session = Depends(get_db),
):
    """A Guest's cards: up to 6 minus the excluded count, newest first. Public."""
    since = datetime.now(timezone.utc) - ELIGIBLE_FOR
    return guest_cards(
        stories_repo.list_feed_stories(db, since=since),
        exclude=_story_ids(exclude),
    )
