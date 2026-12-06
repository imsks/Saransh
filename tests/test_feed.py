"""The public Guest feed (GET /api/v1/feed/guest)."""

import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.db.models import Story

URL = "/api/v1/feed/guest"


@pytest.fixture()
def add(db_session):
    """Store a Story ingested `age` ago; eligible for a Guest unless overridden."""

    def _add(age=timedelta(hours=1), **overrides):
        fields = {
            "title_en": "A national story",
            "summary_en": "Something happened.",
            "image_url": "https://example.com/cover.jpg",
            "source_url": "https://example.com/article",
            "source_label": "Example News",
            "category": "politics",
            "tier": "national",
            "status": "published",
            "created_at": datetime.now(timezone.utc) - age,
        }
        story = Story(**{**fields, **overrides})
        db_session.add(story)
        db_session.commit()
        return str(story.id)

    return _add


@pytest.fixture()
def small_pool(monkeypatch):
    """A pool small enough to overflow."""
    monkeypatch.setattr("app.api.feed.FEED_POOL", 10)


def ids(response):
    assert response.status_code == 200
    return [story["id"] for story in response.json()]


def test_empty_when_there_are_no_stories(client):
    assert ids(client.get(URL)) == []


@pytest.mark.parametrize("tier", ["national", "international"])
def test_serves_national_and_international_without_a_key(client, add, tier):
    story = add(tier=tier)

    assert ids(client.get(URL)) == [story]


@pytest.mark.parametrize(
    "overrides",
    [
        {"tier": "state", "state": "Bihar"},
        {"tier": None},
        {"category": "entertainment"},
        {"category": "sports"},
        {"category": "transport"},
        {"status": "draft"},
    ],
)
def test_never_serves_an_ineligible_story(client, add, overrides):
    add(**overrides)

    assert ids(client.get(URL)) == []


def test_serves_an_old_story_while_it_is_among_the_newest(client, add):
    old = add(age=timedelta(days=90))

    assert ids(client.get(URL)) == [old]


def test_only_the_newest_eligible_stories_are_served(client, add, small_pool):
    for minutes in range(1, 11):
        add(age=timedelta(minutes=minutes), tier="state", state="Bihar")
    add(age=timedelta(minutes=11))

    assert ids(client.get(URL)) == []


def test_ineligible_stories_take_no_places_among_the_newest(client, add, small_pool):
    for minutes in range(1, 11):
        add(age=timedelta(minutes=minutes), status="draft")
    story = add(age=timedelta(minutes=11))

    assert ids(client.get(URL)) == [story]


def test_serves_at_most_six_newest_first(client, add):
    stories = [add(age=timedelta(minutes=minutes)) for minutes in (5, 1, 8, 3)]
    stories += [add(age=timedelta(minutes=minutes)) for minutes in (2, 7, 4, 6)]
    by_minute = dict(zip((5, 1, 8, 3, 2, 7, 4, 6), stories))

    assert ids(client.get(URL)) == [by_minute[m] for m in range(1, 7)]


@pytest.mark.parametrize("repeated", [False, True])
def test_excluded_ids_are_never_returned_and_use_up_places(client, add, repeated):
    stories = [add(age=timedelta(minutes=minutes)) for minutes in range(1, 11)]
    shown = stories[:2]
    query = (
        "&".join(f"exclude={i}" for i in shown)
        if repeated
        else f"exclude={','.join(shown)}"
    )

    assert ids(client.get(f"{URL}?{query}")) == stories[2:6]


def test_an_excluded_id_counts_even_when_its_story_has_aged_out(client, add):
    stories = [add(age=timedelta(minutes=minutes)) for minutes in range(1, 7)]
    gone = uuid.uuid4()

    # The same id twice is one shown Story.
    assert ids(client.get(f"{URL}?exclude={gone},{gone}")) == stories[:5]


@pytest.mark.parametrize("shown", [6, 7])
def test_nothing_is_left_after_six_shown(client, add, shown):
    add()
    exclude = ",".join(str(uuid.uuid4()) for _ in range(shown))

    assert ids(client.get(f"{URL}?exclude={exclude}")) == []


def test_empty_exclude_is_ignored(client, add):
    story = add()

    assert ids(client.get(f"{URL}?exclude=")) == [story]


def test_malformed_exclude_returns_422(client):
    assert client.get(f"{URL}?exclude=not-an-id").status_code == 422
