"""Add the optional source URL for a job description."""

import sqlalchemy as sa
from alembic import op

revision = "a31e84fb708c"
down_revision = "b22f393907ae"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("job_descriptions", sa.Column("source_url", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("job_descriptions", "source_url")
