from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ModelMetricRead(BaseModel):
    id: int
    model_name: str
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    auc_roc: float
    trained_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RetrainResponse(BaseModel):
    message: str
    models: list[str]

