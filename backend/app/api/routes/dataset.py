import pandas as pd
from fastapi import APIRouter, Depends, Query

from app.api.deps import get_admin_user, get_current_user
from app.ml.service import get_dataset_path, get_dataset_sample, model_registry
from app.ml.train_models import train_and_save_models
from app.models.user import User
from app.schemas.analytics import RetrainResponse


router = APIRouter(prefix="/dataset", tags=["dataset"])


@router.get("/sample")
def dataset_sample(
    limit: int = Query(default=25, ge=1, le=100),
    _current_user: User = Depends(get_current_user),
) -> dict[str, object]:
    sample = get_dataset_sample(limit)
    dataset_path = get_dataset_path()
    frame = pd.read_csv(dataset_path)
    stats = {
        "rows": int(len(frame)),
        "columns": int(len(frame.columns)),
        "demand_counts": frame["demand_class"].value_counts().sort_index().to_dict(),
        "numeric_summary": frame[
            ["avg_price_prev_week", "rainfall", "temperature", "festival_indicator"]
        ].describe().round(2).to_dict(),
    }
    return {"items": sample, "stats": stats}


@router.post("/retrain", response_model=RetrainResponse)
def retrain(_admin: User = Depends(get_admin_user)) -> RetrainResponse:
    artifacts = train_and_save_models()
    model_registry.load()
    return RetrainResponse(
        message="Models retrained successfully",
        models=[artifact.model_name for artifact in artifacts],
    )
