"""weather

Revision ID: 20260428_0006
Revises: 20260428_0005
Create Date: 2026-04-28
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "20260428_0006"
down_revision: str | None = "20260428_0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "weather_alerts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("alert_type", sa.String(length=80), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("severity IN ('info', 'warning', 'danger')", name="ck_weather_alerts_severity"),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_weather_alerts_farmer_id"), "weather_alerts", ["farmer_id"], unique=False)
    op.create_index(op.f("ix_weather_alerts_id"), "weather_alerts", ["id"], unique=False)

    op.create_table(
        "farmer_locations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("region", sa.String(length=120), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("farmer_id", name="uq_farmer_locations_farmer_id"),
    )
    op.create_index(op.f("ix_farmer_locations_farmer_id"), "farmer_locations", ["farmer_id"], unique=False)
    op.create_index(op.f("ix_farmer_locations_id"), "farmer_locations", ["id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_farmer_locations_id"), table_name="farmer_locations")
    op.drop_index(op.f("ix_farmer_locations_farmer_id"), table_name="farmer_locations")
    op.drop_table("farmer_locations")
    op.drop_index(op.f("ix_weather_alerts_id"), table_name="weather_alerts")
    op.drop_index(op.f("ix_weather_alerts_farmer_id"), table_name="weather_alerts")
    op.drop_table("weather_alerts")
