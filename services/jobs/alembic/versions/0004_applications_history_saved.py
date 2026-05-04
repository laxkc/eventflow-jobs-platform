"""extend applications, add status history and saved_jobs

Revision ID: 0004
Revises: 0003
Create Date: 2026-05-04

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. extend applications
    op.add_column(
        "applications",
        sa.Column("cover_letter", sa.Text, nullable=False, server_default=""),
    )
    op.add_column(
        "applications",
        sa.Column("resume_url", sa.String(1024), nullable=True),
    )
    op.add_column(
        "applications",
        sa.Column("withdrew_at", sa.DateTime(timezone=True), nullable=True),
    )

    # 2. application_status_history
    op.create_table(
        "application_status_history",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "application_id",
            UUID(as_uuid=True),
            sa.ForeignKey("applications.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("from_status", sa.String(32), nullable=True),
        sa.Column("to_status", sa.String(32), nullable=False),
        sa.Column(
            "changed_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("changed_by", UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        "ix_status_history_application_id",
        "application_status_history",
        ["application_id"],
    )

    # 3. backfill history with the initial submission row for each existing application
    op.execute(
        """
        INSERT INTO application_status_history (id, application_id, from_status, to_status, changed_at)
        SELECT gen_random_uuid(), id, NULL, status, created_at FROM applications
        """
    )

    # 4. saved_jobs
    op.create_table(
        "saved_jobs",
        sa.Column("user_id", UUID(as_uuid=True), nullable=False),
        sa.Column(
            "job_id",
            UUID(as_uuid=True),
            sa.ForeignKey("jobs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "saved_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("user_id", "job_id", name="pk_saved_jobs"),
    )
    op.create_index("ix_saved_jobs_user_id", "saved_jobs", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_saved_jobs_user_id", table_name="saved_jobs")
    op.drop_table("saved_jobs")
    op.drop_index(
        "ix_status_history_application_id",
        table_name="application_status_history",
    )
    op.drop_table("application_status_history")
    op.drop_column("applications", "withdrew_at")
    op.drop_column("applications", "resume_url")
    op.drop_column("applications", "cover_letter")
