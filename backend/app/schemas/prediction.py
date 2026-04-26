from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


CropType = Literal["Wheat", "Rice", "Tomato", "Onion", "Potato", "Maize"]
Region = Literal["North", "South", "East", "West", "Central"]
Season = Literal["Kharif", "Rabi", "Zaid"]
ModelName = Literal["LR", "RF", "XGBoost"]


class PredictionInput(BaseModel):
    crop_type: CropType
    region: Region
    season: Season
    avg_price_prev_week: float = Field(ge=10.0, le=200.0)
    rainfall: float = Field(ge=0.0, le=300.0)
    temperature: float = Field(ge=10.0, le=45.0)
    festival_indicator: int = Field(ge=0, le=1)
    model_used: ModelName = "XGBoost"


class PredictionRead(BaseModel):
    id: int
    user_id: int
    crop_type: str
    region: str
    season: str
    avg_price_prev_week: float
    rainfall: float
    temperature: float
    festival_indicator: int
    model_used: str
    predicted_class: int
    predicted_label: str
    confidence: float
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PredictionResponse(BaseModel):
    prediction: PredictionRead


class PredictionHistoryResponse(BaseModel):
    items: list[PredictionRead]
    page: int
    page_size: int
    total: int
    pages: int

