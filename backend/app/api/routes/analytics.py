from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.ml.service import get_analytics_payload
from app.models.metrics import ModelMetric
from app.models.user import User
from app.schemas.analytics import ModelMetricRead


router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/model-metrics", response_model=list[ModelMetricRead])
def model_metrics(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[ModelMetric]:
    metrics = db.scalars(select(ModelMetric).order_by(ModelMetric.accuracy)).all()
    if metrics:
        return list(metrics)

    payload = get_analytics_payload()
    return [
        ModelMetric(
            model_name=model_name,
            accuracy=values["accuracy"],
            precision=values["precision"],
            recall=values["recall"],
            f1_score=values["f1_score"],
            auc_roc=values["auc_roc"],
        )
        for model_name, values in payload["paper_metrics"].items()
    ]


@router.get("/confusion-matrix")
def confusion_matrix(_current_user: User = Depends(get_current_user)) -> dict[str, object]:
    return {"items": get_analytics_payload()["confusion_matrix"]}


@router.get("/error-over-time")
def error_over_time(_current_user: User = Depends(get_current_user)) -> dict[str, object]:
    return {"items": get_analytics_payload()["error_over_time"]}


@router.get("/feature-importance")
def feature_importance(_current_user: User = Depends(get_current_user)) -> dict[str, object]:
    return {"items": get_analytics_payload()["feature_importance"]}


@router.get("/demand-distribution")
def demand_distribution(_current_user: User = Depends(get_current_user)) -> dict[str, object]:
    return {"items": get_analytics_payload()["demand_distribution"]}

