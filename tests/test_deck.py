"""The reader's deck and read state (GET /api/v1/me/deck, POST /api/v1/me/read)."""

import uuid
from datetime import date, datetime, timedelta, timezone

import pytest

from app.clock import EDITION_WAIT, IST, edition_clock, ist_day, next_midnight
from app.composer import edition_progress
from app.db.models import ReadEvent, Story, User

DECK = "/api/v1/me/deck"
READ = "/api/v1/me/read"
KEY = {"X-API-Key": "test-internal-key"}


@pytest.fixture()
def reader(db_session):
    """Store a User and return the headers the Next.js server sends for them."""

    def _reader(**fields):
        user_id = f"google-{uuid.uuid4()}"
        db_session.add(
            User(
                id=user_id,
                email=f"{user_id}@example.com",
                **{"state": "Bihar", "saransh_topics": [], **fields},
            )
        )
        db_session.commit()
        return {**KEY, "X-User-Id": user_id}

    return _reader


@pytest.fixture()
def add(db_session):
    """Store a Story ingested `age` ago; eligible unless overridden."""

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
def big_pool(monkeypatch):
    """Widen the feed pool so there are enough Stories to fill Editions."""
    monkeypatch.setattr("app.api.deck.FEED_POOL", 100)


@pytest.fixture()
def small_pool(monkeypatch):
    """A pool small enough to overflow."""
    monkeypatch.setattr("app.api.deck.FEED_POOL", 10)


def deck(client, headers):
    response = client.get(DECK, headers=headers)
    assert response.status_code == 200
    return response.json()


def card_ids(body):
    return [card["id"] for card in body["cards"]]


def record(client, headers, *ids):
    response = client.post(READ, json={"story_ids": list(ids)}, headers=headers)
    assert response.status_code == 200
    return response.json()["read_today"]


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"X-API-Key": "wrong", "X-User-Id": "known"},
        {"X-API-Key": "test-api-key", "X-User-Id": "known"},
        KEY,
        {**KEY, "X-User-Id": "nobody"},
    ],
)
def test_me_routes_need_the_internal_key_and_a_known_user(client, db_session, headers):
    db_session.add(User(id="known", email="known@example.com"))
    db_session.commit()

    assert client.get(DECK, headers=headers).status_code == 401
    body = {"story_ids": [str(uuid.uuid4())]}
    assert client.post(READ, json=body, headers=headers).status_code == 401


def test_no_user_id_is_taken_from_the_body_or_query(client, db_session, reader, add):
    me, other = reader(), reader()
    story = add()

    client.post(
        f"{READ}?user_id={other['X-User-Id']}",
        json={"story_ids": [story], "user_id": other["X-User-Id"]},
        headers=me,
    )

    assert [e.user_id for e in db_session.query(ReadEvent)] == [me["X-User-Id"]]


def test_reading_returns_the_first_edition(client, reader, add, big_pool):
    stories = [add(age=timedelta(minutes=m)) for m in range(1, 21)]

    body = deck(client, reader())

    assert body["state"] == "reading"
    assert (body["edition"], body["position"], body["edition_size"]) == (1, 1, 15)
    assert body["read_today"] == 0
    assert card_ids(body) == stories[:15]


def test_resumes_at_the_next_unread_card_and_never_shows_one_twice(
    client, reader, add, big_pool
):
    stories = [add(age=timedelta(minutes=m)) for m in range(1, 21)]
    me = reader()

    assert record(client, me, *stories[:6]) == 6
    body = deck(client, me)

    assert (body["position"], body["read_today"]) == (7, 6)
    assert card_ids(body) == stories[6:15]


def test_a_full_edition_waits_four_hours_then_the_next_opens(
    client, db_session, reader, add, big_pool
):
    stories = [add(age=timedelta(minutes=m)) for m in range(1, 21)]
    me = reader()
    record(client, me, *stories[:15])
    last = max(e.shown_at for e in db_session.query(ReadEvent)).replace(
        tzinfo=timezone.utc
    )

    body = deck(client, me)

    assert (body["state"], body["cards"]) == ("edition_done", [])
    assert (body["edition"], body["position"], body["edition_size"]) == (1, 16, 15)
    assert datetime.fromisoformat(body["next_opens_at"]) == min(
        last + EDITION_WAIT, next_midnight(last)
    )
    assert body["resets_at"] is None

    for event in db_session.query(ReadEvent):
        event.shown_at -= EDITION_WAIT
    db_session.commit()
    body = deck(client, me)

    assert (body["state"], body["edition"], body["position"]) == ("reading", 2, 1)
    assert card_ids(body) == stories[15:]


def test_a_card_recorded_during_the_wait_does_not_end_it(client, reader, add, big_pool):
    stories = [add(age=timedelta(minutes=m)) for m in range(1, 21)]
    me = reader()
    record(client, me, *stories[:15])
    opens_at = deck(client, me)["next_opens_at"]

    record(client, me, stories[15])
    body = deck(client, me)

    assert (body["state"], body["cards"]) == ("edition_done", [])
    assert (body["edition"], body["next_opens_at"]) == (1, opens_at)


def test_caught_up_when_nothing_eligible_is_left(client, reader, add):
    me = reader()
    assert deck(client, me)["state"] == "caught_up"
    story = add()
    record(client, me, story)

    body = deck(client, me)

    assert (body["state"], body["cards"]) == ("caught_up", [])
    assert (body["edition"], body["position"], body["read_today"]) == (1, 2, 1)


def test_nothing_after_the_days_50(client, reader, add, big_pool):
    stories = [add(age=timedelta(minutes=m)) for m in range(1, 53)]
    me = reader()
    assert record(client, me, *stories[:50]) == 50

    body = deck(client, me)

    assert body["state"] == "day_done"
    assert (body["edition"], body["position"], body["edition_size"]) == (4, 11, 10)
    resets_at = datetime.fromisoformat(body["resets_at"])
    assert resets_at == next_midnight(datetime.now(timezone.utc))
    assert body["next_opens_at"] is None


def test_reads_stop_at_the_days_50(client, db_session, reader, add):
    stories = [add(age=timedelta(minutes=m)) for m in range(1, 53)]
    me = reader()
    record(client, me, *stories[:30])

    assert record(client, me, *stories[30:]) == 50
    assert db_session.query(ReadEvent).count() == 50


def test_a_deleted_users_reads_go_with_them(client, db_session, reader, add):
    me, other = reader(), reader()
    story = add()
    record(client, me, story)
    record(client, other, story)

    db_session.query(User).filter_by(id=me["X-User-Id"]).delete()
    db_session.commit()

    assert [e.user_id for e in db_session.query(ReadEvent)] == [other["X-User-Id"]]


def test_one_readers_reading_does_not_touch_anothers(client, reader, add):
    story = add()
    me, other = reader(), reader()
    record(client, me, story)

    assert card_ids(deck(client, other)) == [story]


def test_a_story_read_on_an_earlier_day_never_returns(client, db_session, reader, add):
    story = add()
    me = reader()
    yesterday = datetime.now(timezone.utc) - timedelta(days=1)
    db_session.add(
        ReadEvent(
            user_id=me["X-User-Id"],
            story_id=uuid.UUID(story),
            edition=1,
            shown_at=yesterday,
            ist_day=ist_day(yesterday),
        )
    )
    db_session.commit()

    body = deck(client, me)

    assert (body["state"], body["read_today"], body["position"]) == ("caught_up", 0, 1)
    assert record(client, me, story) == 0


@pytest.mark.parametrize(
    "overrides",
    [
        {"tier": None},
        {"category": "entertainment"},
        {"category": "sports"},
        {"status": "draft"},
        {"tier": "state", "state": "Kerala"},
    ],
)
def test_never_serves_an_ineligible_story(client, reader, add, overrides):
    add(**overrides)

    assert deck(client, reader())["state"] == "caught_up"


def test_an_unread_older_story_does_not_replace_a_read_one(
    client, reader, add, small_pool
):
    stories = [add(age=timedelta(days=m)) for m in range(1, 13)]
    me = reader()
    record(client, me, *stories[:4])

    assert card_ids(deck(client, me)) == stories[4:10]


def test_uses_the_readers_state(client, reader, add):
    story = add(tier="state", state="Bihar")

    assert card_ids(deck(client, reader(state="Bihar"))) == [story]
    assert card_ids(deck(client, reader(state="Atlantis"))) == []


def test_uses_the_readers_topics(client, reader, add, big_pool):
    civic = [
        add(age=timedelta(hours=2, minutes=m), category="civic") for m in range(20)
    ]
    for minutes in range(20):
        add(age=timedelta(minutes=minutes + 1))

    cards = deck(client, reader(saransh_topics=["civic"]))["cards"]

    assert sum(card["id"] in civic for card in cards) == 9


def test_read_is_idempotent_and_ignores_unknown_and_unpublished(
    client, db_session, reader, add
):
    story, draft = add(), add(status="draft")
    me = reader()
    ids = (story, story, draft, str(uuid.uuid4()))

    assert record(client, me, *ids) == 1
    assert record(client, me, *ids) == 1
    assert [str(e.story_id) for e in db_session.query(ReadEvent)] == [story]


def test_read_keeps_the_batch_order_and_numbers_editions(
    client, db_session, reader, add
):
    stories = [add() for _ in range(17)]
    me = reader()
    record(client, me, *stories[:14])
    record(client, me, *stories[14:])

    events = db_session.query(ReadEvent).order_by(ReadEvent.shown_at).all()

    assert [str(e.story_id) for e in events] == stories
    assert [e.edition for e in events] == [1] * 15 + [2] * 2


@pytest.mark.parametrize(
    "story_ids", [[], [str(uuid.uuid4()) for _ in range(51)], ["not-an-id"]]
)
def test_read_rejects_a_bad_batch(client, reader, story_ids):
    response = client.post(READ, json={"story_ids": story_ids}, headers=reader())

    assert response.status_code == 422


@pytest.mark.parametrize(
    "read, progress",
    [
        (0, (1, 15, 0)),
        (14, (1, 15, 14)),
        (15, (2, 15, 0)),
        (30, (3, 10, 0)),
        (40, (4, 10, 0)),
        (50, (4, 10, 10)),
        (60, (4, 10, 10)),
    ],
)
def test_edition_progress(read, progress):
    assert edition_progress(read) == progress


NOON = datetime(2026, 12, 2, 12, 0, tzinfo=IST)
MIDNIGHT = datetime(2026, 12, 3, 0, 0, tzinfo=IST)


@pytest.mark.parametrize("read, edition", [(15, 1), (30, 2), (40, 3)])
def test_clock_next_edition_opens_exactly_four_hours_after_the_last_card(read, edition):
    last = NOON - timedelta(hours=1)

    waiting = edition_clock(read, last, NOON)
    assert (waiting.state, waiting.edition, waiting.opens_at) == (
        "edition_done",
        edition,
        last + EDITION_WAIT,
    )
    assert waiting.read_in_edition == waiting.size

    just_before = edition_clock(read, last, last + EDITION_WAIT - timedelta(seconds=1))
    assert just_before.state == "edition_done"
    opened = edition_clock(read, last, last + EDITION_WAIT)
    assert (opened.state, opened.edition, opened.read_in_edition) == (
        "reading",
        edition + 1,
        0,
    )


def test_clock_mid_edition_starts_no_wait():
    clock = edition_clock(6, NOON - timedelta(minutes=1), NOON)

    assert (clock.state, clock.edition, clock.read_in_edition) == ("reading", 1, 6)
    assert clock.opens_at is None


def test_clock_wait_never_runs_past_midnight_ist():
    last = MIDNIGHT - timedelta(hours=1)

    clock = edition_clock(15, last, last + timedelta(minutes=5))

    assert (clock.state, clock.opens_at) == ("edition_done", MIDNIGHT)


def test_clock_a_reader_starting_at_23_50_ist_starts_fresh_at_midnight():
    before = MIDNIGHT - timedelta(minutes=10)
    assert ist_day(before) != ist_day(MIDNIGHT)

    # After midnight the day's count is 0 again: the first Edition, no wait.
    clock = edition_clock(0, None, MIDNIGHT + timedelta(minutes=1))

    assert (clock.state, clock.edition, clock.read_in_edition) == ("reading", 1, 0)


def test_clock_day_done_after_50_counts_down_to_midnight_ist():
    clock = edition_clock(50, NOON - timedelta(minutes=1), NOON)

    assert (clock.state, clock.edition, clock.size) == ("day_done", 4, 10)
    assert clock.opens_at == MIDNIGHT
    assert next_midnight(MIDNIGHT) == MIDNIGHT + timedelta(days=1)


def test_the_day_turns_over_at_midnight_ist():
    assert ist_day(datetime(2026, 12, 1, 18, 29, tzinfo=timezone.utc)) == date(
        2026, 12, 1
    )
    assert ist_day(datetime(2026, 12, 1, 18, 30, tzinfo=timezone.utc)) == date(
        2026, 12, 2
    )
