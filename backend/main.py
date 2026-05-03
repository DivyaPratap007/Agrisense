from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import analytics, auth, chat, dataset, health as health_routes, marketplace, markets, predict, weather
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.init_db import seed_model_metrics
from app.api.routes.chat import cleanup_old_chat_messages
from app.core.scheduler import start_scheduler, stop_scheduler
from app.ml.seed_markets import seed_markets
from app.ml.service import model_registry
from app.models import ChatMessage, ChatSession, CropScan, FarmerLocation, Market, MarketPrice, Message, ModelMetric, Order, OrderItem, Prediction, Product, Review, SavedMarket, User, WeatherAlert


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    model_registry.load()
    with SessionLocal() as db:
        seed_model_metrics(db)
        seed_markets(db)
        cleanup_old_chat_messages(db)
    start_scheduler()
    yield
    stop_scheduler()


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
app.include_router(marketplace.router, prefix=settings.api_prefix)
app.include_router(markets.router, prefix=settings.api_prefix)
app.include_router(chat.router, prefix=settings.api_prefix)
app.include_router(weather.router, prefix=settings.api_prefix)
app.include_router(health_routes.router, prefix=settings.api_prefix)
app.mount("/uploads", StaticFiles(directory=settings.backend_dir / "uploads", check_dir=False), name="uploads")


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
