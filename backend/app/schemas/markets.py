from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class MarketSummary(BaseModel):
    id: int
    name: str
    city: str
    latitude: float
    longitude: float

    model_config = ConfigDict(from_attributes=True)


class MarketPriceRead(BaseModel):
    id: int
    market_id: int
    crop_type: str
    price_per_kg: float
    recorded_date: date
    trend: Literal["up", "down", "stable"]

    model_config = ConfigDict(from_attributes=True)


class MarketDetail(BaseModel):
    id: int
    name: str
    city: str
    state: str
    region: str
    latitude: float
    longitude: float
    contact: str
    open_days: str
    prices: list[MarketPriceRead]

    model_config = ConfigDict(from_attributes=True)


class MarketRecommendation(BaseModel):
    id: int
    name: str
    city: str
    distance_km: float
    current_price: float
    trend: Literal["up", "down", "stable"]
    expected_change_pct: float
    best_sell_day: str
    transport_cost_estimate: float
    net_revenue_estimate: float
    score: float
    lat: float
    lng: float
    saved: bool = False


class SaveMarketRequest(BaseModel):
    market_id: int = Field(gt=0)


class SavedMarketRead(BaseModel):
    id: int
    saved_at: datetime
    market: MarketSummary

    model_config = ConfigDict(from_attributes=True)
