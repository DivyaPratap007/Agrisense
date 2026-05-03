from __future__ import annotations

from typing import Any


SEVERITY_RANK = {"info": 0, "warning": 1, "danger": 2}


def generate_advisory(forecast_day: dict[str, Any], crop_types: list[str], dry_streak: int = 1) -> list[dict[str, str]]:
    crops = crop_types or ["your crop"]
    date = forecast_day["date"]
    advisories: list[dict[str, str]] = []

    def add(message: str, severity: str, crop: str = "All crops") -> None:
        advisories.append({"message": message, "severity": severity, "crop_type": crop})

    if forecast_day["precipitation_mm"] > 20:
        add(f"Heavy rain expected on {date}. Delay pesticide spraying.", "warning")
    if forecast_day["precipitation_mm"] > 50:
        for crop in crops:
            add(f"Flood risk on {date}. Move harvested {crop} to dry storage.", "danger", crop)
    if forecast_day["temp_max"] > 42:
        for crop in crops:
            add(f"Extreme heat on {date}. Irrigate {crop} early morning.", "danger", crop)
    if forecast_day["temp_min"] < 5:
        for crop in crops:
            add(f"Frost risk on {date}. Cover {crop} seedlings overnight.", "danger", crop)
    if forecast_day["windspeed_kmh"] > 40:
        for crop in crops:
            add(f"Strong winds on {date}. Secure {crop} support structures.", "warning", crop)
    if forecast_day["weathercode"] in [95, 96, 99]:
        add(f"Thunderstorm on {date}. Avoid field work.", "danger")
    if dry_streak >= 3:
        for crop in crops:
            add(f"Dry spell detected. Check irrigation for {crop}.", "warning", crop)

    if not advisories:
        add(f"Weather looks manageable on {date}. Continue regular field monitoring.", "info")
    return advisories


def highest_severity(advisories: list[dict[str, str]]) -> str:
    return max((item["severity"] for item in advisories), key=lambda item: SEVERITY_RANK[item], default="info")
