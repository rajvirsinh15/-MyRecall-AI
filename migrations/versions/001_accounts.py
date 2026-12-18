"""Private accounts, revocable sessions and owner-scoped memory vectors."""

from alembic import op

revision = "001_accounts"
down_revision = None


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute("""CREATE TABLE members (
        id uuid PRIMARY KEY, username text UNIQUE NOT NULL,
        password_hash text NOT NULL, revision bigint NOT NULL DEFAULT 0)""")
    op.execute("""CREATE TABLE sessions (
        digest text PRIMARY KEY, owner uuid NOT NULL REFERENCES members ON DELETE CASCADE,
        expires timestamptz NOT NULL)""")
    op.execute("""CREATE TABLE entries (
        owner uuid REFERENCES members ON DELETE CASCADE, id uuid,
        payload jsonb NOT NULL, PRIMARY KEY(owner,id))""")
    op.execute("""CREATE TABLE passages (
        owner uuid, entry_id uuid, segment integer, embedding vector(384) NOT NULL,
        PRIMARY KEY(owner,entry_id,segment),
        FOREIGN KEY(owner,entry_id) REFERENCES entries(owner,id) ON DELETE CASCADE)""")


def downgrade():
    for table in ["passages", "entries", "sessions", "members"]:
        op.drop_table(table)
