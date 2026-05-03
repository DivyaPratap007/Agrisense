from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_admin_user, get_current_user
from app.core.database import get_db
from app.core.weather_advisory import generate_advisory, highest_severity
from app.core.weather_client import fetch_forecast
from app.models.markets import Market
from app.models.marketplace import Product
from app.models.user import User
from app.models.weather import FarmerLocation, WeatherAlert
from app.schemas.weather import (
    FarmerLocationRead,
    FarmerLocationUpsert,
    ForecastDayRead,
    GenerateAlertsResponse,
    WeatherAlertRead,
    WeatherForecastResponse,
)


router = APIRouter(prefix="/weather", tags=["weather"])


def farmer_crops(db: Session, farmer_id: int) -> list[str]:
    return sorted(
        set(
            db.scalars(
                select(Product.crop_type).where(
                    Product.farmer_id == farmer_id,
                    Product.is_available.is_(True),
                    Product.quantity_kg > 0,
                )
            ).all()
        )
    )


def dry_streaks(days: list[dict]) -> list[int]:
    streak = 0
    values = []
    for day in days:
        if day["precipitation_mm"] < 1:
            streak += 1
        else:
            streak = 0
        values.append(streak)
    return values


async def forecast_with_advisories(lat: float, lng: float, crops: list[str]) -> list[ForecastDayRead]:
    forecast = await fetch_forecast(lat, lng)
    streaks = dry_streaks(forecast["daily"])
    rows = []
    for day, streak in zip(forecast["daily"], streaks):
        advisories = generate_advisory(day, crops, dry_streak=streak)
        rows.append(ForecastDayRead(**day, advisories=advisories, severity=highest_severity(advisories)))
    return rows


@router.post("/location", response_model=FarmerLocationRead)
def save_location(
    payload: FarmerLocationUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FarmerLocation:
    location = db.scalar(select(FarmerLocation).where(FarmerLocation.farmer_id == current_user.id))
    if location:
        location.latitude = payload.latitude
        location.longitude = payload.longitude
        location.region = payload.region
        location.updated_at = datetime.now(timezone.utc)
    else:
        location = FarmerLocation(farmer_id=current_user.id, **payload.model_dump())
        db.add(location)
    db.commit()
    db.refresh(location)
    return location


@router.get("/forecast", response_model=WeatherForecastResponse)
async def get_forecast(
    latitude: float | None = Query(default=None, ge=-90, le=90),
    longitude: float | None = Query(default=None, ge=-180, le=180),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WeatherForecastResponse:
    saved = db.scalar(select(FarmerLocation).where(FarmerLocation.farmer_id == current_user.id))
    lat = latitude if latitude is not None else saved.latitude if saved else None
    lng = longitude if longitude is not None else saved.longitude if saved else None
    if lat is None or lng is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Location not set")

    location_payload = (
        FarmerLocationUpsert(latitude=lat, longitude=lng, region=saved.region if saved else "Manual")
        if lat is not None and lng is not None
        else None
    )
    return WeatherForecastResponse(
        location=location_payload,
        daily=await forecast_with_advisories(lat, lng, farmer_crops(db, current_user.id)),
    )


@router.get("/alerts", response_model=list[WeatherAlertRead])
def get_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[WeatherAlert]:
    alerts = db.scalars(
        select(WeatherAlert)
        .where(
            WeatherAlert.farmer_id == current_user.id,
            WeatherAlert.is_read.is_(False),
            WeatherAlert.severity.in_(["warning", "danger"]),
        )
        .order_by(WeatherAlert.created_at.desc())
    ).all()
    for alert in alerts:
        alert.is_read = True
    db.commit()
    return alerts


@router.post("/alerts/generate", response_model=GenerateAlertsResponse)
async def generate_alerts(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_admin_user),
) -> GenerateAlertsResponse:
    return GenerateAlertsResponse(count=await generate_weather_alerts(db))


@router.get("/regions", response_model=list[str])
def list_weather_regions(db: Session = Depends(get_db), _current_user: User = Depends(get_current_user)) -> list[str]:
    return sorted(set(db.scalars(select(Market.region).order_by(Market.region)).all()))


async def generate_weather_alerts(db: Session) -> int:
    count = 0
    locations = db.scalars(select(FarmerLocation)).all()
    for location in locations:
        crops = farmer_crops(db, location.farmer_id)
        days = await forecast_with_advisories(location.latitude, location.longitude, crops)
        for day in days:
            for advisory in day.advisories:
                if advisory.severity not in {"warning", "danger"}:
                    continue
                exists = db.scalar(
                    select(WeatherAlert).where(
                        WeatherAlert.farmer_id == location.farmer_id,
                        WeatherAlert.message == advisory.message,
                        WeatherAlert.is_read.is_(False),
                    )
                )
                if exists:
                    continue
                db.add(
                    WeatherAlert(
                        farmer_id=location.farmer_id,
                        alert_type=advisory.crop_type,
                        message=advisory.message,
                        severity=advisory.severity,
                        latitude=location.latitude,
                        longitude=location.longitude,
                    )
                )
                count += 1
    db.commit()
    return count
