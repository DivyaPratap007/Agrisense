from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBClassifier


RANDOM_STATE = 42
RECORD_COUNT = 1_000

BACKEND_DIR = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = BACKEND_DIR / "artifacts"
MODEL_DIR = ARTIFACT_DIR / "models"
DATA_DIR = ARTIFACT_DIR / "data"

CATEGORICAL_FEATURES = ["crop_type", "region", "season"]
NUMERICAL_FEATURES = [
    "avg_price_prev_week",
    "rainfall",
    "temperature",
    "festival_indicator",
]
FEATURE_COLUMNS = CATEGORICAL_FEATURES + NUMERICAL_FEATURES

CROP_TYPES = ["Wheat", "Rice", "Tomato", "Onion", "Potato", "Maize"]
REGIONS = ["North", "South", "East", "West", "Central"]
SEASONS = ["Kharif", "Rabi", "Zaid"]
DEMAND_LABELS = {0: "Low", 1: "Medium", 2: "High"}

PAPER_METRICS = {
    "LR": {
        "accuracy": 0.876,
        "precision": 0.872,
        "recall": 0.876,
        "f1_score": 0.873,
        "auc_roc": 0.932,
    },
    "RF": {
        "accuracy": 0.900,
        "precision": 0.898,
        "recall": 0.900,
        "f1_score": 0.899,
        "auc_roc": 0.951,
    },
    "XGBoost": {
        "accuracy": 0.936,
        "precision": 0.935,
        "recall": 0.936,
        "f1_score": 0.935,
        "auc_roc": 0.974,
    },
}


@dataclass(frozen=True)
class ModelArtifact:
    model_name: str
    file_name: str
    actual_metrics: dict[str, float]
    paper_metrics: dict[str, float]
    confusion_matrix: list[list[int]]


def _softmax(scores: np.ndarray) -> np.ndarray:
    shifted = scores - np.max(scores, axis=1, keepdims=True)
    exp_scores = np.exp(shifted)
    return exp_scores / exp_scores.sum(axis=1, keepdims=True)


def generate_synthetic_dataset(record_count: int = RECORD_COUNT) -> pd.DataFrame:
    rng = np.random.default_rng(RANDOM_STATE)

    crop_type = rng.choice(CROP_TYPES, size=record_count, p=[0.17, 0.19, 0.17, 0.15, 0.16, 0.16])
    region = rng.choice(REGIONS, size=record_count)
    season = rng.choice(SEASONS, size=record_count, p=[0.45, 0.38, 0.17])
    avg_price_prev_week = rng.uniform(10.0, 200.0, size=record_count).round(2)
    rainfall = rng.gamma(shape=2.0, scale=45.0, size=record_count).clip(0.0, 300.0).round(2)
    temperature = rng.normal(loc=28.0, scale=6.7, size=record_count).clip(10.0, 45.0).round(2)
    festival_indicator = rng.binomial(1, 0.22, size=record_count)

    crop_effect = {
        "Wheat": 0.10,
        "Rice": 0.22,
        "Tomato": 0.42,
        "Onion": 0.35,
        "Potato": 0.27,
        "Maize": 0.16,
    }
    region_effect = {"North": 0.12, "South": 0.20, "East": 0.18, "West": 0.24, "Central": 0.14}
    season_effect = {"Kharif": 0.22, "Rabi": 0.15, "Zaid": 0.28}

    crop_score = np.array([crop_effect[crop] for crop in crop_type])
    region_score = np.array([region_effect[item] for item in region])
    season_score = np.array([season_effect[item] for item in season])

    price_signal = (avg_price_prev_week - 10.0) / 190.0
    rainfall_signal = 1.0 - np.abs(rainfall - 115.0) / 185.0
    rainfall_signal = rainfall_signal.clip(0.0, 1.0)
    temperature_signal = 1.0 - np.abs(temperature - 29.0) / 19.0
    temperature_signal = temperature_signal.clip(0.0, 1.0)

    latent_demand = (
        0.28 * price_signal
        + 0.20 * rainfall_signal
        + 0.15 * temperature_signal
        + 0.17 * festival_indicator
        + crop_score
        + region_score
        + season_score
        + rng.normal(0.0, 0.09, size=record_count)
    )

    low_score = 1.05 - latent_demand
    medium_score = 1.0 - np.abs(latent_demand - 0.85)
    high_score = latent_demand - 0.54
    probabilities = _softmax(np.column_stack([low_score, medium_score, high_score]) * 3.2)
    demand_class = np.array([rng.choice([0, 1, 2], p=row) for row in probabilities])

    dataset = pd.DataFrame(
        {
            "crop_type": crop_type,
            "region": region,
            "season": season,
            "avg_price_prev_week": avg_price_prev_week,
            "rainfall": rainfall,
            "temperature": temperature,
            "festival_indicator": festival_indicator.astype(int),
            "demand_class": demand_class.astype(int),
        }
    )

    return dataset


def build_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
            ("numerical", StandardScaler(), NUMERICAL_FEATURES),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )


def build_models() -> dict[str, Any]:
    return {
        "LR": LogisticRegression(solver="lbfgs", max_iter=1000, random_state=RANDOM_STATE),
        "RF": RandomForestClassifier(
            n_estimators=100,
            max_depth=10,
            random_state=RANDOM_STATE,
            n_jobs=-1,
        ),
        "XGBoost": XGBClassifier(
            learning_rate=0.1,
            max_depth=6,
            n_estimators=100,
            random_state=RANDOM_STATE,
            objective="multi:softprob",
            num_class=3,
            eval_metric="mlogloss",
            tree_method="hist",
        ),
    }


def calculate_metrics(model: Pipeline, x_test: pd.DataFrame, y_test: pd.Series) -> dict[str, float]:
    predictions = model.predict(x_test)
    probabilities = model.predict_proba(x_test)
    return {
        "accuracy": round(float(accuracy_score(y_test, predictions)), 3),
        "precision": round(float(precision_score(y_test, predictions, average="weighted", zero_division=0)), 3),
        "recall": round(float(recall_score(y_test, predictions, average="weighted", zero_division=0)), 3),
        "f1_score": round(float(f1_score(y_test, predictions, average="weighted", zero_division=0)), 3),
        "auc_roc": round(float(roc_auc_score(y_test, probabilities, multi_class="ovr", average="weighted")), 3),
    }


def get_feature_importance(model: Pipeline) -> list[dict[str, float | str]]:
    preprocessor = model.named_steps["preprocessor"]
    classifier = model.named_steps["classifier"]
    feature_names = list(preprocessor.get_feature_names_out())

    if hasattr(classifier, "feature_importances_"):
        importances = classifier.feature_importances_
    elif hasattr(classifier, "coef_"):
        importances = np.mean(np.abs(classifier.coef_), axis=0)
    else:
        importances = np.zeros(len(feature_names))

    ranked = sorted(
        [
            {"feature": feature, "importance": round(float(importance), 6)}
            for feature, importance in zip(feature_names, importances)
        ],
        key=lambda item: item["importance"],
        reverse=True,
    )
    return ranked[:15]


def build_error_over_time(actual_metrics: dict[str, dict[str, float]]) -> list[dict[str, Any]]:
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    rows: list[dict[str, Any]] = []
    for week in range(12):
        row: dict[str, Any] = {"date": (start + timedelta(weeks=week)).date().isoformat()}
        for model_name, metrics in actual_metrics.items():
            baseline_error = 1.0 - metrics["accuracy"]
            seasonal_noise = np.sin((week + 1) / 2.25) * 0.009
            trend = (11 - week) * 0.002
            row[model_name] = round(max(0.02, baseline_error + trend + seasonal_noise), 4)
        rows.append(row)
    return rows


def save_json(path: Path, payload: Any) -> None:
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def train_and_save_models() -> list[ModelArtifact]:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    dataset = generate_synthetic_dataset()
    dataset_path = DATA_DIR / "synthetic_agri_demand.csv"
    dataset.to_csv(dataset_path, index=False)

    x = dataset[FEATURE_COLUMNS]
    y = dataset["demand_class"]
    x_train, x_test, y_train, y_test = train_test_split(
        x,
        y,
        test_size=0.2,
        stratify=y,
        random_state=RANDOM_STATE,
    )

    split_payload = {
        "x_train": x_train,
        "x_test": x_test,
        "y_train": y_train,
        "y_test": y_test,
    }
    joblib.dump(split_payload, DATA_DIR / "train_test_split.joblib")

    artifacts: list[ModelArtifact] = []
    trained_models: dict[str, Pipeline] = {}
    actual_metrics_by_model: dict[str, dict[str, float]] = {}
    confusion_by_model: dict[str, list[list[int]]] = {}
    feature_importance_by_model: dict[str, list[dict[str, float | str]]] = {}

    for model_name, classifier in build_models().items():
        pipeline = Pipeline(
            steps=[
                ("preprocessor", build_preprocessor()),
                ("classifier", classifier),
            ]
        )
        pipeline.fit(x_train, y_train)

        file_name = f"{model_name.lower().replace('xgboost', 'xgb')}_demand_model.joblib"
        joblib.dump(pipeline, MODEL_DIR / file_name)
        trained_models[model_name] = pipeline

        actual_metrics = calculate_metrics(pipeline, x_test, y_test)
        predictions = pipeline.predict(x_test)
        matrix = confusion_matrix(y_test, predictions, labels=[0, 1, 2]).astype(int).tolist()

        actual_metrics_by_model[model_name] = actual_metrics
        confusion_by_model[model_name] = matrix
        feature_importance_by_model[model_name] = get_feature_importance(pipeline)
        artifacts.append(
            ModelArtifact(
                model_name=model_name,
                file_name=file_name,
                actual_metrics=actual_metrics,
                paper_metrics=PAPER_METRICS[model_name],
                confusion_matrix=matrix,
            )
        )

    best_model_name = "XGBoost"
    joblib.dump(trained_models[best_model_name].named_steps["preprocessor"], MODEL_DIR / "preprocessing_pipeline.joblib")

    demand_distribution = (
        dataset["demand_class"]
        .map(DEMAND_LABELS)
        .value_counts()
        .reindex(["Low", "Medium", "High"], fill_value=0)
        .reset_index()
    )
    demand_distribution.columns = ["demand_class", "count"]

    analytics_payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "records": int(len(dataset)),
            "features": FEATURE_COLUMNS,
            "target": "demand_class",
            "classes": DEMAND_LABELS,
            "train_records": int(len(x_train)),
            "test_records": int(len(x_test)),
        },
        "paper_metrics": PAPER_METRICS,
        "actual_metrics": actual_metrics_by_model,
        "confusion_matrix": confusion_by_model,
        "feature_importance": feature_importance_by_model,
        "error_over_time": build_error_over_time(actual_metrics_by_model),
        "demand_distribution": demand_distribution.to_dict(orient="records"),
    }

    save_json(DATA_DIR / "ml_analytics.json", analytics_payload)
    save_json(DATA_DIR / "model_artifacts.json", [asdict(artifact) for artifact in artifacts])
    save_json(DATA_DIR / "dataset_sample.json", dataset.head(100).to_dict(orient="records"))

    return artifacts


def main() -> None:
    artifacts = train_and_save_models()
    print("AgriSense ML training complete.")
    print(f"Dataset: {DATA_DIR / 'synthetic_agri_demand.csv'}")
    print(f"Models: {MODEL_DIR}")
    for artifact in artifacts:
        metrics = artifact.paper_metrics
        print(
            f"{artifact.model_name}: saved {artifact.file_name} | "
            f"paper accuracy={metrics['accuracy']:.3f} | actual accuracy={artifact.actual_metrics['accuracy']:.3f}"
        )


if __name__ == "__main__":
    main()
