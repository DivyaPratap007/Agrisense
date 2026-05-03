"""markets

Revision ID: 20260428_0004
Revises: 20260428_0003
Create Date: 2026-04-28
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "20260428_0004"
down_revision: str | None = "20260428_0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "markets",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("city", sa.String(length=120), nullable=False),
        sa.Column("state", sa.String(length=120), nullable=False),
        sa.Column("region", sa.String(length=40), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("contact", sa.String(length=120), nullable=False),
        sa.Column("open_days", sa.String(length=120), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_markets_city"), "markets", ["city"], unique=False)
    op.create_index(op.f("ix_markets_id"), "markets", ["id"], unique=False)
    op.create_index(op.f("ix_markets_region"), "markets", ["region"], unique=False)
    op.create_index(op.f("ix_markets_state"), "markets", ["state"], unique=False)

    op.create_table(
        "market_prices",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("market_id", sa.Integer(), nullable=False),
        sa.Column("crop_type", sa.String(length=80), nullable=False),
        sa.Column("price_per_kg", sa.Float(), nullable=False),
        sa.Column("recorded_date", sa.Date(), nullable=False),
        sa.Column("trend", sa.String(length=20), nullable=False),
        sa.CheckConstraint("trend IN ('up', 'down', 'stable')", name="ck_market_prices_trend"),
        sa.ForeignKeyConstraint(["market_id"], ["markets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("market_id", "crop_type", "recorded_date", name="uq_market_crop_date"),
    )
    op.create_index(op.f("ix_market_prices_crop_type"), "market_prices", ["crop_type"], unique=False)
    op.create_index(op.f("ix_market_prices_id"), "market_prices", ["id"], unique=False)
    op.create_index(op.f("ix_market_prices_market_id"), "market_prices", ["market_id"], unique=False)
    op.create_index(op.f("ix_market_prices_recorded_date"), "market_prices", ["recorded_date"], unique=False)

    op.create_table(
        "saved_markets",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("market_id", sa.Integer(), nullable=False),
        sa.Column("saved_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["market_id"], ["markets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("farmer_id", "market_id", name="uq_saved_farmer_market"),
    )
    op.create_index(op.f("ix_saved_markets_farmer_id"), "saved_markets", ["farmer_id"], unique=False)
    op.create_index(op.f("ix_saved_markets_id"), "saved_markets", ["id"], unique=False)
    op.create_index(op.f("ix_saved_markets_market_id"), "saved_markets", ["market_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_saved_markets_market_id"), table_name="saved_markets")
    op.drop_index(op.f("ix_saved_markets_id"), table_name="saved_markets")
    op.drop_index(op.f("ix_saved_markets_farmer_id"), table_name="saved_markets")
    op.drop_table("saved_markets")
    op.drop_index(op.f("ix_market_prices_recorded_date"), table_name="market_prices")
    op.drop_index(op.f("ix_market_prices_market_id"), table_name="market_prices")
    op.drop_index(op.f("ix_market_prices_id"), table_name="market_prices")
    op.drop_index(op.f("ix_market_prices_crop_type"), table_name="market_prices")
    op.drop_table("market_prices")
    op.drop_index(op.f("ix_markets_state"), table_name="markets")
    op.drop_index(op.f("ix_markets_region"), table_name="markets")
    op.drop_index(op.f("ix_markets_id"), table_name="markets")
    op.drop_index(op.f("ix_markets_city"), table_name="markets")
    op.drop_table("markets")
