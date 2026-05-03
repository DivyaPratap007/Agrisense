from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.geo import haversine
from app.ml.price_forecast import forecast_price_trend
from app.models.markets import Market, MarketPrice, SavedMarket
from app.models.user import User
from app.schemas.markets import (
    MarketDetail,
    MarketPriceRead,
    MarketRecommendation,
    MarketSummary,
    SaveMarketRequest,
    SavedMarketRead,
)


router = APIRouter(prefix="/markets", tags=["markets"])


def latest_prices_for_crop(crop_type: str) -> Select[tuple[Market, MarketPrice]]:
    latest_dates = (
        select(MarketPrice.market_id, func.max(MarketPrice.recorded_date).label("latest_date"))
        .where(MarketPrice.crop_type == crop_type)
        .group_by(MarketPrice.market_id)
        .subquery()
    )
    return (
        select(Market, MarketPrice)
        .join(MarketPrice, MarketPrice.market_id == Market.id)
        .join(latest_dates, (latest_dates.c.market_id == Market.id) & (latest_dates.c.latest_date == MarketPrice.recorded_date))
        .where(MarketPrice.crop_type == crop_type)
    )


@router.get("/recommend", response_model=list[MarketRecommendation])
def recommend_markets(
    crop_type: str,
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    quantity_kg: float = Query(gt=0),
    max_distance_km: float = Query(default=200, ge=1, le=2000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MarketRecommendation]:
    saved_ids = set(
        db.scalars(select(SavedMarket.market_id).where(SavedMarket.farmer_id == current_user.id)).all()
    )
    recommendations: list[MarketRecommendation] = []

    for market, price in db.execute(latest_prices_for_crop(crop_type)).all():
        distance = haversine(latitude, longitude, market.latitude, market.longitude)
        if distance > max_distance_km:
            continue

        forecast = forecast_price_trend(crop_type, market.state)
        trend_score = {"up": 1.0, "stable": 0.5, "down": 0.1}[str(forecast["trend"])]
        distance_score = 1 / max(distance, 1.0)
        score = (price.price_per_kg * 0.5) + (distance_score * 0.3) + (trend_score * 0.2)
        transport_cost = round(distance * quantity_kg * 0.08, 2)
        net_revenue = round((price.price_per_kg * quantity_kg) - transport_cost, 2)

        recommendations.append(
            MarketRecommendation(
                id=market.id,
                name=market.name,
                city=market.city,
                distance_km=round(distance, 1),
                current_price=round(price.price_per_kg, 2),
                trend=forecast["trend"],
                expected_change_pct=float(forecast["expected_change_pct"]),
                best_sell_day=str(forecast["best_sell_day"]),
                transport_cost_estimate=transport_cost,
                net_revenue_estimate=net_revenue,
                score=round(score, 4),
                lat=market.latitude,
                lng=market.longitude,
                saved=market.id in saved_ids,
            )
        )

    return sorted(recommendations, key=lambda item: item.score, reverse=True)[:5]


@router.get("", response_model=list[MarketSummary])
def list_markets(db: Session = Depends(get_db)) -> list[Market]:
    return db.scalars(select(Market).order_by(Market.state, Market.city)).all()


@router.get("/saved", response_model=list[SavedMarketRead])
def saved_markets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SavedMarket]:
    return db.scalars(
        select(SavedMarket)
        .options(joinedload(SavedMarket.market))
        .where(SavedMarket.farmer_id == current_user.id)
        .order_by(SavedMarket.saved_at.desc())
    ).all()


@router.post("/saved", response_model=SavedMarketRead, status_code=status.HTTP_201_CREATED)
def save_market(
    payload: SaveMarketRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SavedMarket:
    market = db.get(Market, payload.market_id)
    if not market:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Market not found")

    existing = db.scalar(
        select(SavedMarket).where(SavedMarket.farmer_id == current_user.id, SavedMarket.market_id == payload.market_id)
    )
    if existing:
        return db.scalars(select(SavedMarket).options(joinedload(SavedMarket.market)).where(SavedMarket.id == existing.id)).one()

    saved = SavedMarket(farmer_id=current_user.id, market_id=payload.market_id)
    db.add(saved)
    db.commit()
    return db.scalars(select(SavedMarket).options(joinedload(SavedMarket.market)).where(SavedMarket.id == saved.id)).one()


@router.delete("/saved/{market_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_market(
    market_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    saved = db.scalar(select(SavedMarket).where(SavedMarket.farmer_id == current_user.id, SavedMarket.market_id == market_id))
    if not saved:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved market not found")
    db.delete(saved)
    db.commit()


@router.get("/{market_id}", response_model=MarketDetail)
def get_market(market_id: int, db: Session = Depends(get_db)) -> MarketDetail:
    market = db.get(Market, market_id)
    if not market:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Market not found")
    start_date = date.today() - timedelta(days=29)
    prices = db.scalars(
        select(MarketPrice)
        .where(MarketPrice.market_id == market.id, MarketPrice.recorded_date >= start_date)
        .order_by(MarketPrice.crop_type.asc(), MarketPrice.recorded_date.asc())
    ).all()
    return MarketDetail(
        id=market.id,
        name=market.name,
        city=market.city,
        state=market.state,
        region=market.region,
        latitude=market.latitude,
        longitude=market.longitude,
        contact=market.contact,
        open_days=market.open_days,
        prices=prices,
    )


@router.get("/{market_id}/prices", response_model=list[MarketPriceRead])
def market_prices(
    market_id: int,
    crop_type: str,
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),
) -> list[MarketPrice]:
    if not db.get(Market, market_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Market not found")
    start_date = date.today() - timedelta(days=days - 1)
    return db.scalars(
        select(MarketPrice)
        .where(
            MarketPrice.market_id == market_id,
            MarketPrice.crop_type == crop_type,
            MarketPrice.recorded_date >= start_date,
        )
        .order_by(MarketPrice.recorded_date.asc())
    ).all()
