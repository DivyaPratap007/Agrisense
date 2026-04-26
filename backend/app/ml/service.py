from __future__ import annotations

import json
from pathlib import Path
from threading import Lock
from typing import Any

import joblib
import pandas as pd

from app.core.config import settings
from app.ml.train_models import (
    DATA_DIR,
    FEATURE_COLUMNS,
    MODEL_DIR,
    PAPER_METRICS,
    train_and_save_models,
)


DEMAND_LABELS = {0: "Low", 1: "Medium", 2: "High"}
MODEL_FILES = {
    "LR": "lr_demand_model.joblib",
    "RF": "rf_demand_model.joblib",
    "XGBoost": "xgb_demand_model.joblib",
}


class ModelRegistry:
    def __init__(self) -> None:
        self._models: dict[str, Any] = {}
        self._lock = Lock()

    @property
    def models(self) -> dict[str, Any]:
        return self._models

    def load(self) -> None:
        with self._lock:
            missing = [file_name for file_name in MODEL_FILES.values() if not (MODEL_DIR / file_name).exists()]
            if missing:
                train_and_save_models()

            self._models = {
                model_name: joblib.load(MODEL_DIR / file_name)
                for model_name, file_name in MODEL_FILES.items()
            }

    def predict(self, payload: dict[str, Any], model_name: str) -> tuple[int, str, float]:
        if not self._models:
            self.load()
        if model_name not in self._models:
            raise KeyError(f"Unsupported model: {model_name}")

        frame = pd.DataFrame([{column: payload[column] for column in FEATURE_COLUMNS}])
        model = self._models[model_name]
        probabilities = model.predict_proba(frame)[0]
        predicted_class = int(probabilities.argmax())
        confidence = round(float(probabilities[predicted_class]), 4)
        return predicted_class, DEMAND_LABELS[predicted_class], confidence


model_registry = ModelRegistry()


def read_json_artifact(file_name: str, default: Any) -> Any:
    path = settings.data_dir / file_name
    if not path.exists():
        train_and_save_models()
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def get_analytics_payload() -> dict[str, Any]:
    payload = read_json_artifact("ml_analytics.json", {})
    if not payload:
        return {
            "paper_metrics": PAPER_METRICS,
            "actual_metrics": {},
            "confusion_matrix": {},
            "feature_importance": {},
            "error_over_time": [],
            "demand_distribution": [],
        }
    return payload


def get_dataset_sample(limit: int = 100) -> list[dict[str, Any]]:
    sample = read_json_artifact("dataset_sample.json", [])
    return sample[:limit]


def get_dataset_path() -> Path:
    if not DATA_DIR.exists() or not (DATA_DIR / "synthetic_agri_demand.csv").exists():
        train_and_save_models()
    return DATA_DIR / "synthetic_agri_demand.csv"
