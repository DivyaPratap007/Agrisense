from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import analytics, auth, dataset, predict
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.init_db import seed_model_metrics
from app.ml.service import model_registry
from app.models import ModelMetric, Prediction, User


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    model_registry.load()
    with SessionLocal() as db:
        seed_model_metrics(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="AI-powered agricultural demand intelligence backend.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(predict.router, prefix=settings.api_prefix)
app.include_router(analytics.router, prefix=settings.api_prefix)
app.include_router(dataset.router, prefix=settings.api_prefix)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
