"""Keep delivery state across server restarts without duplicating task text."""
from alembic import op

revision = "003_reminders"
down_revision = "002_security"


def upgrade():
    op.execute("""CREATE TABLE reminders (
        owner uuid NOT NULL, entry_id uuid NOT NULL,
        channel text NOT NULL CHECK(channel IN ('email','laptop')),
        fire_at timestamptz NOT NULL, retry_at timestamptz NOT NULL,
        attempts int NOT NULL DEFAULT 0, sent_at timestamptz,
        PRIMARY KEY(owner,entry_id,channel),
        FOREIGN KEY(owner,entry_id) REFERENCES entries(owner,id) ON DELETE CASCADE)""")
    op.execute("CREATE INDEX pending_reminders ON reminders(retry_at) WHERE sent_at IS NULL")


def downgrade():
    op.drop_table("reminders")
