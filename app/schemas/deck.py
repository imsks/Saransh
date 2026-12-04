from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.stories import StoryOut

MAX_READ_BATCH = 50


class ReadIn(BaseModel):
    story_ids: List[UUID] = Field(min_length=1, max_length=MAX_READ_BATCH)


class ReadOut(BaseModel):
    read_today: int


class DeckOut(BaseModel):
    state: Literal["reading", "caught_up", "edition_done", "day_done"]
    edition: int
    # The place in the Edition of the first of `cards`, from 1.
    position: int
    edition_size: int
    read_today: int
    cards: List[StoryOut]
    next_opens_at: Optional[datetime] = None
    resets_at: Optional[datetime] = None
