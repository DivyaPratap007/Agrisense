from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


Severity = Literal["info", "warning", "danger"]


class FarmerLocationUpsert(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    region: str = Field(min_length=2, max_length=120)


class FarmerLocationRead(FarmerLocationUpsert):
    id: int
    farmer_id: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class WeatherAdvisoryRead(BaseModel):
    message: str
    severity: Severity
    crop_type: str


class ForecastDayRead(BaseModel):
    date: str
    temp_max: float
    temp_min: float
    precipitation_mm: float
    windspeed_kmh: float
    weathercode: int
    condition: str
    advisories: list[WeatherAdvisoryRead]
    severity: Severity


class WeatherForecastResponse(BaseModel):
    location: FarmerLocationUpsert | None
    daily: list[ForecastDayRead]


class WeatherAlertRead(BaseModel):
    id: int
    alert_type: str
    message: str
    severity: Severity
    latitude: float
    longitude: float
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class GenerateAlertsResponse(BaseModel):
    count: int
