"""Account controls and a separate local operator identity."""
from alembic import op

revision = "002_security"
down_revision = "001_accounts"


def upgrade():
    for statement in [
        "ALTER TABLE members ADD COLUMN suspended boolean NOT NULL DEFAULT false, ADD COLUMN email text UNIQUE, ADD COLUMN recovery text",
        "CREATE TABLE operator_login (id integer PRIMARY KEY CHECK(id=1), password_hash text NOT NULL)",
        "CREATE TABLE operator_sessions (digest text PRIMARY KEY, expires timestamptz NOT NULL)",
        "CREATE TABLE activity (at timestamptz DEFAULT now(), event text NOT NULL)",
        "CREATE INDEX recent_activity ON activity(at)",
        "CREATE TABLE feedback (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz DEFAULT now(), message text NOT NULL, resolved boolean NOT NULL DEFAULT false)",
    ]:
        op.execute(statement)


def downgrade():
    for name in ["feedback","activity","operator_sessions","operator_login"]:
        op.execute("DROP TABLE "+name)
    op.execute("ALTER TABLE members DROP COLUMN suspended, DROP COLUMN email, DROP COLUMN recovery")
