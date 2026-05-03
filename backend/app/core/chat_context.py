from __future__ import annotations

from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.health import CropScan
from app.models.markets import Market, MarketPrice, SavedMarket
from app.models.marketplace import Product


def current_season(month: int | None = None) -> str:
    month = month or date.today().month
    if month in {6, 7, 8, 9, 10}:
        return "Kharif"
    if month in {11, 12, 1, 2, 3}:
        return "Rabi"
    return "Zaid"


async def build_farmer_context(user_id: int, db: Session) -> str:
    products = db.scalars(
        select(Product)
        .where(Product.farmer_id == user_id, Product.is_available.is_(True), Product.quantity_kg > 0)
        .order_by(Product.created_at.desc())
        .limit(10)
    ).all()

    scans = db.scalars(
        select(CropScan)
        .where(CropScan.farmer_id == user_id)
        .order_by(CropScan.created_at.desc())
        .limit(3)
    ).all()

    crop_types = sorted({product.crop_type for product in products})
    market_lines: list[str] = []
    if crop_types:
        latest_dates = (
            select(MarketPrice.market_id, MarketPrice.crop_type, func.max(MarketPrice.recorded_date).label("latest_date"))
            .where(MarketPrice.crop_type.in_(crop_types))
            .group_by(MarketPrice.market_id, MarketPrice.crop_type)
            .subquery()
        )
        rows = db.execute(
            select(Market, MarketPrice)
            .join(MarketPrice, MarketPrice.market_id == Market.id)
            .join(
                latest_dates,
                (latest_dates.c.market_id == Market.id)
                & (latest_dates.c.crop_type == MarketPrice.crop_type)
                & (latest_dates.c.latest_date == MarketPrice.recorded_date),
            )
            .where(MarketPrice.crop_type.in_(crop_types))
            .order_by(MarketPrice.price_per_kg.desc())
            .limit(3)
        ).all()
        market_lines = [
            f"- {price.crop_type}: {market.name}, {market.city} at INR {price.price_per_kg:.2f}/kg ({price.trend})"
            for market, price in rows
        ]

    saved_rows = db.execute(
        select(SavedMarket, Market)
        .join(Market, Market.id == SavedMarket.market_id)
        .where(SavedMarket.farmer_id == user_id)
        .order_by(SavedMarket.saved_at.desc())
        .limit(3)
    ).all()

    parts = [f"Current Indian crop season: {current_season()}."]
    if products:
        parts.append("Active farmer listings:")
        parts.extend(
            f"- {product.crop_type}: {product.quantity_kg:.0f} kg at INR {product.price_per_kg:.2f}/kg in {product.region}"
            for product in products
        )
    else:
        parts.append("Active farmer listings: none found.")

    if scans:
        parts.append("Recent crop scan results:")
        parts.extend(
            f"- {scan.crop_name}: {scan.disease_name}, severity {scan.severity}; treatment: {scan.organic_remedy[:180]}"
            for scan in scans
        )
    else:
        parts.append("Recent crop scan results: none found.")

    parts.append("Top market signals for listed crops:")
    parts.extend(market_lines or ["- No current market prices found for listed crops."])

    if saved_rows:
        parts.append("Saved markets:")
        parts.extend(f"- {market.name}, {market.city}" for _saved, market in saved_rows)
    return "\n".join(parts)


async def build_quick_questions(user_id: int, db: Session) -> list[str]:
    questions: list[str] = []
    product = db.scalar(
        select(Product)
        .where(Product.farmer_id == user_id, Product.is_available.is_(True), Product.quantity_kg > 0)
        .order_by(Product.created_at.desc())
    )
    if product:
        questions.append(f"When is the best time to sell my {product.crop_type}?")

    scan = db.scalar(select(CropScan).where(CropScan.farmer_id == user_id).order_by(CropScan.created_at.desc()))
    if scan:
        questions.append(f"How do I treat {scan.disease_name} in my {scan.crop_name}?")

    saved = db.execute(
        select(Market)
        .join(SavedMarket, SavedMarket.market_id == Market.id)
        .where(SavedMarket.farmer_id == user_id)
        .order_by(SavedMarket.saved_at.desc())
    ).first()
    if saved:
        questions.append(f"What is today's price at {saved[0].name}?")

    questions.append("What government schemes can help me?")
    fallback = [
        "How can I prevent crop disease this season?",
        "Which crop has better market demand now?",
        "How should I store my harvest before selling?",
    ]
    for item in fallback:
        if len(questions) >= 4:
            break
        questions.append(item)
    return questions[:4]
