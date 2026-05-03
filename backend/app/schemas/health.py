from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CropScanResponse(BaseModel):
    id: int
    farmer_id: int
    image_url: str
    crop_name: str
    disease_name: str
    confidence_pct: float
    severity: str
    affected_part: str
    organic_remedy: str
    chemical_remedy: str
    dosage_timeline: str
    is_healthy: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CropScanHistoryResponse(BaseModel):
    items: list[CropScanResponse]
    page: int
    page_size: int
    total: int


class ClaudeHealthResult(BaseModel):
    is_healthy: bool
    disease_name: str
    confidence_pct: float = Field(ge=0, le=100)
    severity: str = Field(pattern="^(mild|moderate|severe|none)$")
    affected_part: str
    organic_remedy: str
    chemical_remedy: str
    dosage_timeline: str
