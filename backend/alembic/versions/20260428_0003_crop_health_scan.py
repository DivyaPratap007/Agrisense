"""crop_health_scan

Revision ID: 20260428_0003
Revises: 20260427_0002
Create Date: 2026-04-28
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "20260428_0003"
down_revision: str | None = "20260427_0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "crop_scans",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("image_url", sa.String(length=500), nullable=False),
        sa.Column("crop_name", sa.String(length=120), nullable=False),
        sa.Column("disease_name", sa.String(length=160), nullable=False),
        sa.Column("confidence_pct", sa.Float(), nullable=False),
        sa.Column("severity", sa.String(length=40), nullable=False),
        sa.Column("affected_part", sa.String(length=80), nullable=False),
        sa.Column("organic_remedy", sa.Text(), nullable=False),
        sa.Column("chemical_remedy", sa.Text(), nullable=False),
        sa.Column("dosage_timeline", sa.Text(), nullable=False),
        sa.Column("is_healthy", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("severity IN ('mild', 'moderate', 'severe', 'none')", name="ck_crop_scans_severity"),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_crop_scans_farmer_id"), "crop_scans", ["farmer_id"], unique=False)
    op.create_index(op.f("ix_crop_scans_id"), "crop_scans", ["id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_crop_scans_id"), table_name="crop_scans")
    op.drop_index(op.f("ix_crop_scans_farmer_id"), table_name="crop_scans")
    op.drop_table("crop_scans")
