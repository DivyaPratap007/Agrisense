from __future__ import annotations

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from app.core.config import settings
from app.core.database import SessionLocal


scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")


async def generate_alerts_job() -> None:
    from app.api.routes.weather import generate_weather_alerts

    with SessionLocal() as db:
        await generate_weather_alerts(db)


def start_scheduler() -> None:
    if settings.environment != "production":
        return
    if not scheduler.get_job("weather-alerts-daily"):
        scheduler.add_job(
            generate_alerts_job,
            CronTrigger(hour=6, minute=0, timezone="Asia/Kolkata"),
            id="weather-alerts-daily",
            replace_existing=True,
        )
    if not scheduler.running:
        scheduler.start()


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
