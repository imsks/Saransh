"""Tests for /users/sync and /me."""

import uuid

import pytest

from app.db.models import User

INTERNAL = {"X-API-Key": "test-internal-key"}


def _sync(client, user_id=None, **overrides):
    user_id = user_id or f"google-{uuid.uuid4()}"
    payload = {
        "id": user_id,
        "email": f"{user_id}@example.com",
        "name": "Priya Sharma",
        "picture": "https://example.com/p.png",
        **overrides,
    }
    return client.post("/api/v1/users/sync", json=payload, headers=INTERNAL)


def _as(user_id):
    return {**INTERNAL, "X-User-Id": user_id}


def _rajniti_user(db_session, **fields):
    user = User(
        id=f"google-{uuid.uuid4()}",
        email=f"{uuid.uuid4()}@example.com",
        **{"onboarding_completed": False, "onboarded_from": "rajniti", **fields},
    )
    db_session.add(user)
    db_session.commit()
    return user


# ---------------------------------------------------------------------------
# Trust boundary
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "headers",
    [{}, {"X-API-Key": "wrong"}, {"X-API-Key": "test-api-key"}, {"X-API-Key": b"\xe9"}],
)
def test_user_endpoints_require_the_internal_key(client, headers):
    """The ingest key and missing, wrong or non-ASCII keys must never act as a User."""
    user_id = _sync(client).json()["id"]
    headers = {**headers, "X-User-Id": user_id}

    assert (
        client.post("/api/v1/users/sync", json={}, headers=headers).status_code == 401
    )
    assert client.get("/api/v1/me", headers=headers).status_code == 401


@pytest.mark.parametrize("user_id", [None, "google-unknown"])
def test_me_rejects_a_missing_or_unknown_user(client, user_id):
    headers = INTERNAL if user_id is None else _as(user_id)
    assert client.get("/api/v1/me", headers=headers).status_code == 401


def test_the_acting_user_comes_from_the_header(client):
    alice = _sync(client).json()["id"]
    _sync(client)

    assert client.get("/api/v1/me", headers=_as(alice)).json()["id"] == alice


# ---------------------------------------------------------------------------
# POST /users/sync
# ---------------------------------------------------------------------------


def test_first_sign_in_creates_a_saransh_acquired_user(client, db_session):
    response = _sync(client, user_id="google-new")

    assert response.status_code == 200
    body = response.json()
    assert body["created"] is True
    assert body["onboarded_from"] == "saransh"
    assert body["name"] == "Priya Sharma"
    assert (body["state"], body["topics"]) == (None, [])

    user = db_session.get(User, "google-new")
    assert user.onboarding_completed is False
    assert user.onboarded_from == "saransh"
    assert user.saransh_onboarded_at is None
    assert user.created_at and user.updated_at


def test_signing_in_to_saransh_never_changes_where_a_rajniti_user_came_from(
    client, db_session
):
    user = _rajniti_user(db_session, name="Old")

    body = _sync(client, user_id=user.id, email=user.email).json()

    assert body["onboarded_from"] == "rajniti"
    db_session.refresh(user)
    assert user.onboarded_from == "rajniti"


def test_repeat_sign_in_refreshes_profile(client, db_session):
    user = _rajniti_user(db_session, name="Old", state="Kerala")

    body = _sync(
        client, user_id=user.id, email=user.email, name="New", picture="p2"
    ).json()

    assert body["created"] is False
    assert body["picture"] == "p2"
    db_session.refresh(user)
    assert (user.name, user.state) == ("New", "Kerala")


def test_sync_refuses_an_email_owned_by_another_user(client):
    first = _sync(client).json()

    assert _sync(client, email=first["email"]).status_code == 409


def test_concurrent_first_sign_in_for_one_google_account_is_not_rejected(
    client, db_session, monkeypatch
):
    """The loser of an insert race reloads the winner's row instead of getting 409."""
    winner = _rajniti_user(db_session, name="Winner")
    real_get = db_session.get
    calls = {"n": 0}

    def stale_first_read(model, ident, *args, **kwargs):
        calls["n"] += 1
        return None if calls["n"] == 1 else real_get(model, ident, *args, **kwargs)

    monkeypatch.setattr(db_session, "get", stale_first_read)

    response = _sync(client, user_id=winner.id, email=winner.email, name="Late")

    assert response.status_code == 200
    assert response.json()["created"] is False
