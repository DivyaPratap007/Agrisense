from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import httpx


OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
WMO_CONDITIONS = {code: "Unknown weather" for code in range(100)}
WMO_CONDITIONS.update(
    {
        0: "Clear sky",
        1: "Mainly clear",
        2: "Partly cloudy",
        3: "Overcast",
        45: "Fog",
        48: "Depositing rime fog",
        51: "Light drizzle",
        53: "Moderate drizzle",
        55: "Dense drizzle",
        56: "Light freezing drizzle",
        57: "Dense freezing drizzle",
        61: "Slight rain",
        63: "Moderate rain",
        65: "Heavy rain",
        66: "Light freezing rain",
        67: "Heavy freezing rain",
        71: "Slight snow fall",
        73: "Moderate snow fall",
        75: "Heavy snow fall",
        77: "Snow grains",
        80: "Slight rain showers",
        81: "Moderate rain showers",
        82: "Violent rain showers",
        85: "Slight snow showers",
        86: "Heavy snow showers",
        95: "Thunderstorm",
        96: "Thunderstorm with slight hail",
        99: "Thunderstorm with heavy hail",
    }
)

_CACHE: dict[tuple[float, float], tuple[datetime, dict[str, Any]]] = {}
_TTL = timedelta(hours=1)


async def fetch_forecast(lat: float, lng: float) -> dict[str, Any]:
    key = (round(float(lat), 4), round(float(lng), 4))
    now = datetime.now(timezone.utc)
    cached = _CACHE.get(key)
    if cached and now - cached[0] < _TTL:
        return cached[1]

    params = {
        "latitude": lat,
        "longitude": lng,
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,weathercode",
        "timezone": "auto",
        "forecast_days": 7,
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        response = await client.get(OPEN_METEO_URL, params=params)
        response.raise_for_status()
        payload = response.json()

    daily = payload.get("daily", {})
    rows = []
    for index, forecast_date in enumerate(daily.get("time", [])[:7]):
        code = int(daily.get("weathercode", [0])[index])
        rows.append(
            {
                "date": forecast_date,
                "temp_max": float(daily.get("temperature_2m_max", [0])[index]),
                "temp_min": float(daily.get("temperature_2m_min", [0])[index]),
                "precipitation_mm": float(daily.get("precipitation_sum", [0])[index]),
                "windspeed_kmh": float(daily.get("windspeed_10m_max", [0])[index]),
                "weathercode": code,
                "condition": WMO_CONDITIONS.get(code, "Unknown weather"),
            }
        )
    parsed = {"daily": rows, "current": rows[0] if rows else None}
    _CACHE[key] = (now, parsed)
    return parsed
