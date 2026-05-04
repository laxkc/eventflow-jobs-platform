"""create companies and extend jobs

Revision ID: 0003
Revises: 0002
Create Date: 2026-05-04

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY, UUID

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. companies table
    op.create_table(
        "companies",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(120), nullable=False, unique=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("logo_url", sa.String(1024), nullable=True),
        sa.Column("website", sa.String(1024), nullable=True),
        sa.Column("size", sa.String(64), nullable=True),
        sa.Column("industry", sa.String(120), nullable=True),
        sa.Column("description_md", sa.Text, nullable=False, server_default=""),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_companies_slug", "companies", ["slug"], unique=True)

    # 2. seed a placeholder company so we can backfill jobs.company_id
    op.execute(
        """
        INSERT INTO companies (id, slug, name, description_md)
        SELECT gen_random_uuid(), 'placeholder', 'Placeholder', ''
        WHERE NOT EXISTS (SELECT 1 FROM companies WHERE slug = 'placeholder')
        """
    )

    # 3. extend jobs
    op.add_column("jobs", sa.Column("company_id", UUID(as_uuid=True), nullable=True))
    op.add_column("jobs", sa.Column("location", sa.String(255), nullable=False, server_default=""))
    op.add_column(
        "jobs",
        sa.Column("work_mode", sa.String(16), nullable=False, server_default="remote"),
    )
    op.add_column(
        "jobs",
        sa.Column("employment_type", sa.String(16), nullable=False, server_default="full_time"),
    )
    op.add_column(
        "jobs",
        sa.Column("level", sa.String(16), nullable=False, server_default="mid"),
    )
    op.add_column("jobs", sa.Column("salary_min", sa.Integer, nullable=True))
    op.add_column("jobs", sa.Column("salary_max", sa.Integer, nullable=True))
    op.add_column(
        "jobs", sa.Column("currency", sa.String(3), nullable=False, server_default="USD")
    )
    op.add_column(
        "jobs",
        sa.Column("tags", ARRAY(sa.String), nullable=False, server_default="{}"),
    )
    op.add_column(
        "jobs", sa.Column("requirements_md", sa.Text, nullable=False, server_default="")
    )
    op.add_column(
        "jobs", sa.Column("benefits_md", sa.Text, nullable=False, server_default="")
    )
    op.add_column(
        "jobs",
        sa.Column("status", sa.String(16), nullable=False, server_default="published"),
    )
    op.add_column("jobs", sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))

    # 4. backfill company_id for existing rows to the placeholder company
    op.execute(
        """
        UPDATE jobs
        SET company_id = (SELECT id FROM companies WHERE slug = 'placeholder')
        WHERE company_id IS NULL
        """
    )

    # 5. rename existing description -> description_md (already exists from migration 0001)
    op.alter_column("jobs", "description", new_column_name="description_md")

    # 6. enforce constraints + add indexes
    op.alter_column("jobs", "company_id", nullable=False)
    op.create_foreign_key(
        "fk_jobs_company_id_companies",
        "jobs",
        "companies",
        ["company_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index("ix_jobs_company_id", "jobs", ["company_id"])
    op.create_index("ix_jobs_level", "jobs", ["level"])
    op.create_index("ix_jobs_status", "jobs", ["status"])
    op.create_index("ix_jobs_created_at", "jobs", ["created_at"])
    op.create_index("ix_jobs_tags", "jobs", ["tags"], postgresql_using="gin")


def downgrade() -> None:
    op.drop_index("ix_jobs_tags", table_name="jobs", postgresql_using="gin")
    op.drop_index("ix_jobs_created_at", table_name="jobs")
    op.drop_index("ix_jobs_status", table_name="jobs")
    op.drop_index("ix_jobs_level", table_name="jobs")
    op.drop_index("ix_jobs_company_id", table_name="jobs")
    op.drop_constraint("fk_jobs_company_id_companies", "jobs", type_="foreignkey")
    op.alter_column("jobs", "description_md", new_column_name="description")
    op.drop_column("jobs", "expires_at")
    op.drop_column("jobs", "status")
    op.drop_column("jobs", "benefits_md")
    op.drop_column("jobs", "requirements_md")
    op.drop_column("jobs", "tags")
    op.drop_column("jobs", "currency")
    op.drop_column("jobs", "salary_max")
    op.drop_column("jobs", "salary_min")
    op.drop_column("jobs", "level")
    op.drop_column("jobs", "employment_type")
    op.drop_column("jobs", "work_mode")
    op.drop_column("jobs", "location")
    op.drop_column("jobs", "company_id")
    op.drop_index("ix_companies_slug", table_name="companies")
    op.drop_table("companies")
