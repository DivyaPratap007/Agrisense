from math import ceil

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.ml.service import DEMAND_LABELS, model_registry
from app.models.prediction import Prediction
from app.models.user import User
from app.schemas.prediction import (
    PredictionHistoryResponse,
    PredictionInput,
    PredictionRead,
    PredictionResponse,
)


router = APIRouter(prefix="/predict", tags=["prediction"])


def serialize_prediction(prediction: Prediction) -> PredictionRead:
    return PredictionRead(
        id=prediction.id,
        user_id=prediction.user_id,
        crop_type=prediction.crop_type,
        region=prediction.region,
        season=prediction.season,
        avg_price_prev_week=prediction.avg_price_prev_week,
        rainfall=prediction.rainfall,
        temperature=prediction.temperature,
        festival_indicator=prediction.festival_indicator,
        model_used=prediction.model_used,
        predicted_class=prediction.predicted_class,
        predicted_label=DEMAND_LABELS[prediction.predicted_class],
        confidence=prediction.confidence,
        created_at=prediction.created_at,
    )


@router.post("", response_model=PredictionResponse, status_code=status.HTTP_201_CREATED)
def create_prediction(
    payload: PredictionInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PredictionResponse:
    try:
        predicted_class, _label, confidence = model_registry.predict(
            payload.model_dump(exclude={"model_used"}),
            payload.model_used,
        )
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    prediction = Prediction(
        user_id=current_user.id,
        crop_type=payload.crop_type,
        region=payload.region,
        season=payload.season,
        avg_price_prev_week=payload.avg_price_prev_week,
        rainfall=payload.rainfall,
        temperature=payload.temperature,
        festival_indicator=payload.festival_indicator,
        model_used=payload.model_used,
        predicted_class=predicted_class,
        confidence=confidence,
    )
    db.add(prediction)
    db.commit()
    db.refresh(prediction)
    return PredictionResponse(prediction=serialize_prediction(prediction))


@router.get("/history", response_model=PredictionHistoryResponse)
def get_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    crop_type: str | None = None,
    region: str | None = None,
    model_used: str | None = None,
    predicted_class: int | None = Query(default=None, ge=0, le=2),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PredictionHistoryResponse:
    statement: Select[tuple[Prediction]] = select(Prediction).where(Prediction.user_id == current_user.id)
    count_statement = select(func.count()).select_from(Prediction).where(Prediction.user_id == current_user.id)

    filters = []
    if crop_type:
        filters.append(Prediction.crop_type == crop_type)
    if region:
        filters.append(Prediction.region == region)
    if model_used:
        filters.append(Prediction.model_used == model_used)
    if predicted_class is not None:
        filters.append(Prediction.predicted_class == predicted_class)

    for condition in filters:
        statement = statement.where(condition)
        count_statement = count_statement.where(condition)

    total = int(db.scalar(count_statement) or 0)
    items = db.scalars(
        statement.order_by(Prediction.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PredictionHistoryResponse(
        items=[serialize_prediction(item) for item in items],
        page=page,
        page_size=page_size,
        total=total,
        pages=ceil(total / page_size) if total else 0,
    )


@router.get("/{prediction_id}", response_model=PredictionRead)
def get_prediction(
    prediction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PredictionRead:
    prediction = db.get(Prediction, prediction_id)
    if not prediction or prediction.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prediction not found")
    return serialize_prediction(prediction)

