"""Session-bound push devices and per-occurrence delivery history."""
from alembic import op

revision = "004_push"
down_revision = "003_reminders"

def upgrade():
    op.execute("CREATE TABLE push_identity (singleton boolean PRIMARY KEY CHECK(singleton), material text NOT NULL)")
    op.execute("""CREATE TABLE push_devices (
        endpoint text PRIMARY KEY, session_id text UNIQUE NOT NULL REFERENCES sessions(digest) ON DELETE CASCADE,
        subscription jsonb NOT NULL, zone text NOT NULL, morning text NOT NULL, preview boolean NOT NULL)""")
    op.execute("""CREATE TABLE push_log (
        endpoint text REFERENCES push_devices ON DELETE CASCADE, token text,
        created timestamptz DEFAULT now(), PRIMARY KEY(endpoint,token))""")

def downgrade():
    for table in ("push_log","push_devices","push_identity"):
        op.drop_table(table)
