from datetime import datetime, timezone

from sqlalchemy import Boolean, CheckConstraint, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class CropScan(Base):
    __tablename__ = "crop_scans"
    __table_args__ = (
        CheckConstraint("severity IN ('mild', 'moderate', 'severe', 'none')", name="ck_crop_scans_severity"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    crop_name: Mapped[str] = mapped_column(String(120), nullable=False)
    disease_name: Mapped[str] = mapped_column(String(160), nullable=False)
    confidence_pct: Mapped[float] = mapped_column(Float, nullable=False)
    severity: Mapped[str] = mapped_column(String(40), nullable=False)
    affected_part: Mapped[str] = mapped_column(String(80), nullable=False)
    organic_remedy: Mapped[str] = mapped_column(Text, nullable=False)
    chemical_remedy: Mapped[str] = mapped_column(Text, nullable=False)
    dosage_timeline: Mapped[str] = mapped_column(Text, nullable=False)
    is_healthy: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
