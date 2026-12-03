"""read_events.user_id references users

A deleted User's reads go with them. Rows already left by deleted Users are
removed first. This migration never alters `users`.

Revision ID: b4c5d6e7f8a9
Revises: a2b3c4d5e6f7
Create Date: 2026-12-02 00:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "b4c5d6e7f8a9"
down_revision: Union[str, Sequence[str], None] = "a2b3c4d5e6f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

NAME = "fk_read_events_user_id"


def upgrade() -> None:
    op.execute(
        sa.text("DELETE FROM read_events WHERE user_id NOT IN (SELECT id FROM users)")
    )
    with op.batch_alter_table("read_events") as batch:
        batch.create_foreign_key(NAME, "users", ["user_id"], ["id"], ondelete="CASCADE")


def downgrade() -> None:
    with op.batch_alter_table("read_events") as batch:
        batch.drop_constraint(NAME, type_="foreignkey")
