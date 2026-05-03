from __future__ import annotations

from calendar import month_name
from datetime import date, timedelta

from app.ml.service import model_registry


REGION_MAP = {
    "Delhi": "North",
    "Uttar Pradesh": "North",
    "Punjab": "North",
    "Haryana": "North",
    "Rajasthan": "West",
    "Gujarat": "West",
    "Maharashtra": "West",
    "Madhya Pradesh": "Central",
    "Karnataka": "South",
}


def current_season(month: int | None = None) -> str:
    month = month or date.today().month
    if month in {6, 7, 8, 9, 10}:
        return "Kharif"
    if month in {11, 12, 1, 2, 3}:
        return "Rabi"
    return "Zaid"


def normalize_region(region: str) -> str:
    return REGION_MAP.get(region, region if region in {"North", "South", "East", "West", "Central"} else "North")


def forecast_price_trend(
    crop_type: str,
    region: str,
    season: str | None = None,
    temperature: float = 29.0,
    rainfall: float = 100.0,
) -> dict[str, float | int | str]:
    resolved_season = season or current_season()
    payload = {
        "crop_type": crop_type,
        "region": normalize_region(region),
        "season": resolved_season,
        "avg_price_prev_week": 75.0,
        "rainfall": float(rainfall),
        "temperature": float(temperature),
        "festival_indicator": 1 if date.today().month in {1, 3, 8, 10, 11} else 0,
    }

    predicted_class, label, confidence = model_registry.predict(payload, "XGBoost")
    trend = "stable"
    change = 0.0
    sell_offset = 2
    if predicted_class == 2:
        trend = "up"
        change = round(2.0 + confidence * 6.0, 2)
        sell_offset = 3
    elif predicted_class == 0:
        trend = "down"
        change = round(-(1.5 + confidence * 5.0), 2)
        sell_offset = 0
    else:
        change = round((confidence - 0.5) * 2.0, 2)
        sell_offset = 1

    best_day = date.today() + timedelta(days=sell_offset)
    best_sell_day = "Sell today" if sell_offset == 0 else f"Sell in {sell_offset} day{'s' if sell_offset != 1 else ''}"
    return {
        "trend": trend,
        "forecast_days": 3,
        "expected_change_pct": change,
        "best_sell_day": best_sell_day,
        "best_sell_date": best_day.isoformat(),
        "season": resolved_season,
        "demand_label": label,
        "month": month_name[date.today().month],
    }
