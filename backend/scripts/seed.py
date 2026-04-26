from __future__ import annotations

import random
import sys
from pathlib import Path

import pandas as pd
from sqlalchemy import select

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.append(str(ROOT))

from app.core.database import Base, SessionLocal, engine
from app.core.init_db import seed_model_metrics
from app.core.security import hash_password
from app.ml.service import model_registry
from app.ml.train_models import FEATURE_COLUMNS, train_and_save_models
from app.models.prediction import Prediction
from app.models.user import User


def upsert_user(email: str, name: str, role: str, password: str, db) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user:
        user.name = name
        user.role = role
        return user

    user = User(
        email=email,
        name=name,
        role=role,
        hashed_password=hash_password(password),
    )
    db.add(user)
    db.flush()
    return user


def main() -> None:
    Base.metadata.create_all(bind=engine)
    artifacts = train_and_save_models()
    model_registry.load()

    dataset_path = ROOT / "artifacts" / "data" / "synthetic_agri_demand.csv"
    frame = pd.read_csv(dataset_path).sample(n=50, random_state=42).reset_index(drop=True)

    with SessionLocal() as db:
        seed_model_metrics(db)
        admin = upsert_user("admin@agrisense.local", "AgriSense Admin", "admin", "AdminPass123", db)
        farmer = upsert_user("farmer@agrisense.local", "Demo Farmer", "user", "FarmerPass123", db)
        db.flush()

        users = [admin, farmer]
        db.query(Prediction).filter(Prediction.user_id.in_([user.id for user in users])).delete(
            synchronize_session=False
        )

        for index, row in frame.iterrows():
            model_name = random.choice(["LR", "RF", "XGBoost"])
            payload = {column: row[column].item() if hasattr(row[column], "item") else row[column] for column in FEATURE_COLUMNS}
            predicted_class, _label, confidence = model_registry.predict(payload, model_name)
            db.add(
                Prediction(
                    user_id=users[index % len(users)].id,
                    crop_type=str(payload["crop_type"]),
                    region=str(payload["region"]),
                    season=str(payload["season"]),
                    avg_price_prev_week=float(payload["avg_price_prev_week"]),
                    rainfall=float(payload["rainfall"]),
                    temperature=float(payload["temperature"]),
                    festival_indicator=int(payload["festival_indicator"]),
                    model_used=model_name,
                    predicted_class=predicted_class,
                    confidence=confidence,
                )
            )

        db.commit()

    print("Seed complete.")
    print(f"Models trained: {', '.join(artifact.model_name for artifact in artifacts)}")
    print("Admin login: admin@agrisense.local / AdminPass123")
    print("Farmer login: farmer@agrisense.local / FarmerPass123")


if __name__ == "__main__":
    main()
