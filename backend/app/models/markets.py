from datetime import date, datetime, timezone

from sqlalchemy import CheckConstraint, Date, DateTime, Float, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Market(Base):
    __tablename__ = "markets"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    city: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    region: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    contact: Mapped[str] = mapped_column(String(120), nullable=False)
    open_days: Mapped[str] = mapped_column(String(120), nullable=False)

    prices = relationship("MarketPrice", back_populates="market", cascade="all, delete-orphan")
    saved_by = relationship("SavedMarket", back_populates="market", cascade="all, delete-orphan")


class MarketPrice(Base):
    __tablename__ = "market_prices"
    __table_args__ = (
        CheckConstraint("trend IN ('up', 'down', 'stable')", name="ck_market_prices_trend"),
        UniqueConstraint("market_id", "crop_type", "recorded_date", name="uq_market_crop_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    market_id: Mapped[int] = mapped_column(ForeignKey("markets.id", ondelete="CASCADE"), index=True, nullable=False)
    crop_type: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    price_per_kg: Mapped[float] = mapped_column(Float, nullable=False)
    recorded_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    trend: Mapped[str] = mapped_column(String(20), nullable=False)

    market = relationship("Market", back_populates="prices")


class SavedMarket(Base):
    __tablename__ = "saved_markets"
    __table_args__ = (UniqueConstraint("farmer_id", "market_id", name="uq_saved_farmer_market"),)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    market_id: Mapped[int] = mapped_column(ForeignKey("markets.id", ondelete="CASCADE"), index=True, nullable=False)
    saved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    farmer = relationship("User", back_populates="saved_markets")
    market = relationship("Market", back_populates="saved_by")
