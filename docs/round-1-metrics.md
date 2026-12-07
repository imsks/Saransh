# Round-1 metrics

How to read each success measure in [#132](https://github.com/imsks/Saransh/issues/132) after week 1. Guest and sign-up measures come from PostHog. Reader measures and the guardrail come from `read_events`: reader cards fire no events.

| Measure | Target | Read from |
|---|---|---|
| Readers with reads on 3+ days in a week (North Star) | Pilot: 8 / 15 / 30 | [SQL](#north-star) |
| Guests who reach card 6 | 60% | [PostHog funnel](#guests-who-reach-card-6) |
| Guests who reach the end page and sign in | 20% | [PostHog funnel](#guest-end-page-to-sign-in) |
| New sign-ins who submit onboarding | 85% | [PostHog funnel](#new-sign-in-to-onboarding) |
| Started editions that reach their done screen | Half | [SQL](#started-editions-that-reach-their-done-screen) |
| Cards served without a source | 0, always | [SQL](#guardrail-cards-without-a-source) |

## SQL

Read-only Postgres queries. Run them against the production database, for example with `psql "$DATABASE_URL"`. Days are IST days.

The first two cover the last 7 full days. For a fixed week, replace the two expressions in `bounds` with dates, such as `DATE '2026-12-07'` and `DATE '2026-12-13'`.

### North Star

Readers with reads on 3 or more IST days in a 7-day window.

```sql
WITH bounds AS (
  SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date - 7 AS first_day,
         (now() AT TIME ZONE 'Asia/Kolkata')::date - 1 AS last_day
),
reading_days AS (
  SELECT r.user_id, COUNT(DISTINCT r.ist_day) AS days
  FROM read_events r
  JOIN bounds b ON r.ist_day BETWEEN b.first_day AND b.last_day
  GROUP BY r.user_id
)
SELECT COUNT(*) FILTER (WHERE days >= 3) AS north_star_readers,
       COUNT(*) AS readers_in_window
FROM reading_days;
```

### Started editions that reach their done screen

An edition is started once one of its cards is shown, and done once all of them are (15, 15, 10 and 10, as in `EDITION_SIZES` in [composer.py](../app/composer.py)). A full edition is what opens the done screen.

```sql
WITH bounds AS (
  SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date - 7 AS first_day,
         (now() AT TIME ZONE 'Asia/Kolkata')::date - 1 AS last_day
),
editions AS (
  SELECT r.user_id, r.ist_day, r.edition, COUNT(*) AS cards
  FROM read_events r
  JOIN bounds b ON r.ist_day BETWEEN b.first_day AND b.last_day
  GROUP BY r.user_id, r.ist_day, r.edition
),
sizes (edition, size) AS (
  VALUES (1, 15), (2, 15), (3, 10), (4, 10)
)
SELECT COUNT(*) AS started,
       COUNT(*) FILTER (WHERE e.cards >= s.size) AS done,
       ROUND(100.0 * COUNT(*) FILTER (WHERE e.cards >= s.size) / NULLIF(COUNT(*), 0), 1) AS done_percent
FROM editions e
JOIN sizes s ON s.edition = e.edition;
```

### Guardrail: cards without a source

Stories in `read_events` with no `source_url` or no `source_label`, over all time. Expected: 0.

```sql
SELECT COUNT(DISTINCT s.id) AS stories_without_source
FROM read_events r
JOIN stories s ON s.id = r.story_id
WHERE COALESCE(TRIM(s.source_url), '') = ''
   OR COALESCE(TRIM(s.source_label), '') = '';
```

`read_events` holds signed-in reads, plus the Guest cards carried over at sign-in. Cards shown to a Guest who never signs in are not in it.

## PostHog funnels

A person builds these once in PostHog (Product analytics → New insight → Funnel) and saves them. Count unique persons.

### Guests who reach card 6

1. `guest_card_viewed` where `position` = 1
2. `guest_card_viewed` where `position` = 6

### Guest end page to sign-in

1. `guest_end_shown`
2. `signed_in`

To see where people drop, add `sign_in_clicked` where `location` is `guest_end` or `deck_header` between the two as a second saved funnel.

### New sign-in to onboarding

1. `signed_in` where `new_user` = true
2. `onboarding_completed`
