from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.markets import Market, MarketPrice


CROP_TYPES = ["Wheat", "Rice", "Tomato", "Onion", "Potato", "Maize"]

MARKETS = [
    ("Azadpur Mandi", "Delhi", "Delhi", "North", 28.7196, 77.1769, "011-27676400", "Mon-Sat"),
    ("Ghazipur Mandi", "Delhi", "Delhi", "North", 28.6250, 77.3144, "011-22770000", "Mon-Sat"),
    ("Lucknow Mandi", "Lucknow", "Uttar Pradesh", "North", 26.8467, 80.9462, "0522-2435000", "Mon-Sat"),
    ("Agra Mandi", "Agra", "Uttar Pradesh", "North", 27.1767, 78.0081, "0562-2420200", "Mon-Sat"),
    ("Kanpur Mandi", "Kanpur", "Uttar Pradesh", "North", 26.4499, 80.3319, "0512-2556800", "Mon-Sat"),
    ("Amritsar Mandi", "Amritsar", "Punjab", "North", 31.6340, 74.8723, "0183-2560398", "Mon-Sat"),
    ("Ludhiana Mandi", "Ludhiana", "Punjab", "North", 30.9010, 75.8573, "0161-2401700", "Mon-Sat"),
    ("Karnal Mandi", "Karnal", "Haryana", "North", 29.6857, 76.9905, "0184-2265800", "Mon-Sat"),
    ("Hisar Mandi", "Hisar", "Haryana", "North", 29.1492, 75.7217, "01662-234380", "Mon-Sat"),
    ("Nashik Mandi", "Nashik", "Maharashtra", "West", 19.9975, 73.7898, "0253-2507350", "Mon-Sat"),
    ("Pune APMC", "Pune", "Maharashtra", "West", 18.5362, 73.8744, "020-24261134", "Mon-Sat"),
    ("Indore Mandi", "Indore", "Madhya Pradesh", "Central", 22.7196, 75.8577, "0731-2364200", "Mon-Sat"),
    ("Bhopal Mandi", "Bhopal", "Madhya Pradesh", "Central", 23.2599, 77.4126, "0755-2737400", "Mon-Sat"),
    ("Jaipur Muhana Mandi", "Jaipur", "Rajasthan", "West", 26.8467, 75.7623, "0141-2770022", "Mon-Sat"),
    ("Jodhpur Mandi", "Jodhpur", "Rajasthan", "West", 26.2389, 73.0243, "0291-2740700", "Mon-Sat"),
    ("Kota Mandi", "Kota", "Rajasthan", "West", 25.2138, 75.8648, "0744-2325344", "Mon-Sat"),
    ("Udaipur Mandi", "Udaipur", "Rajasthan", "West", 24.5854, 73.7125, "0294-2411260", "Mon-Sat"),
    ("Ahmedabad APMC", "Ahmedabad", "Gujarat", "West", 23.0225, 72.5714, "079-26871100", "Mon-Sat"),
    ("Surat APMC", "Surat", "Gujarat", "West", 21.1702, 72.8311, "0261-2408000", "Mon-Sat"),
    ("Rajkot Mandi", "Rajkot", "Gujarat", "West", 22.3039, 70.8022, "0281-2389050", "Mon-Sat"),
    ("Vadodara APMC", "Vadodara", "Gujarat", "West", 22.3072, 73.1812, "0265-2515200", "Mon-Sat"),
    ("Bengaluru Yeshwanthpur APMC", "Bengaluru", "Karnataka", "South", 13.0285, 77.5409, "080-23471990", "Mon-Sat"),
    ("Mysuru Mandi", "Mysuru", "Karnataka", "South", 12.2958, 76.6394, "0821-2446000", "Mon-Sat"),
    ("Hubballi APMC", "Hubballi", "Karnataka", "South", 15.3647, 75.1240, "0836-2222500", "Mon-Sat"),
    ("Belagavi Mandi", "Belagavi", "Karnataka", "South", 15.8497, 74.4977, "0831-2424242", "Mon-Sat"),
]

BASE_PRICES = {
    "Wheat": 27.0,
    "Rice": 38.0,
    "Tomato": 24.0,
    "Onion": 31.0,
    "Potato": 22.0,
    "Maize": 24.5,
}

REGION_ADJUSTMENT = {"North": 1.0, "South": 1.08, "East": 0.98, "West": 1.12, "Central": 0.95}


def price_for(crop: str, region: str, market_index: int, day_offset: int) -> float:
    base = BASE_PRICES[crop] * REGION_ADJUSTMENT[region]
    market_variation = ((market_index % 7) - 3) * 0.65
    crop_variation = (CROP_TYPES.index(crop) - 2) * 0.35
    day_wave = ((day_offset % 10) - 5) * 0.28
    return round(max(8.0, base + market_variation + crop_variation + day_wave), 2)


def trend_for(today_price: float, yesterday_price: float) -> str:
    if today_price > yesterday_price + 0.35:
        return "up"
    if today_price < yesterday_price - 0.35:
        return "down"
    return "stable"


def seed_markets(db: Session) -> None:
    existing = {market.name: market for market in db.scalars(select(Market)).all()}
    for index, (name, city, state, region, lat, lng, contact, open_days) in enumerate(MARKETS):
        market = existing.get(name)
        if not market:
            market = Market(
                name=name,
                city=city,
                state=state,
                region=region,
                latitude=lat,
                longitude=lng,
                contact=contact,
                open_days=open_days,
            )
            db.add(market)
            db.flush()

        for crop in CROP_TYPES:
            previous_price = price_for(crop, region, index, 31)
            for offset in range(29, -1, -1):
                recorded_date = date.today() - timedelta(days=offset)
                exists = db.scalar(
                    select(MarketPrice).where(
                        MarketPrice.market_id == market.id,
                        MarketPrice.crop_type == crop,
                        MarketPrice.recorded_date == recorded_date,
                    )
                )
                if exists:
                    previous_price = exists.price_per_kg
                    continue
                price = price_for(crop, region, index, offset)
                db.add(
                    MarketPrice(
                        market_id=market.id,
                        crop_type=crop,
                        price_per_kg=price,
                        recorded_date=recorded_date,
                        trend=trend_for(price, previous_price),
                    )
                )
                previous_price = price
    db.commit()


def main() -> None:
    with SessionLocal() as db:
        seed_markets(db)
    print("Seeded 25 Indian mandis with 30 days of crop price history.")


if __name__ == "__main__":
    main()
