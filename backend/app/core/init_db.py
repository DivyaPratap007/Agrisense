from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ml.train_models import PAPER_METRICS
from app.models.metrics import ModelMetric


def seed_model_metrics(db: Session) -> None:
    for model_name, values in PAPER_METRICS.items():
        metric = db.scalar(select(ModelMetric).where(ModelMetric.model_name == model_name))
        if metric:
            metric.accuracy = values["accuracy"]
            metric.precision = values["precision"]
            metric.recall = values["recall"]
            metric.f1_score = values["f1_score"]
            metric.auc_roc = values["auc_roc"]
            metric.trained_at = datetime.now(timezone.utc)
        else:
            db.add(
                ModelMetric(
                    model_name=model_name,
                    accuracy=values["accuracy"],
                    precision=values["precision"],
                    recall=values["recall"],
                    f1_score=values["f1_score"],
                    auc_roc=values["auc_roc"],
                )
            )
    db.commit()

