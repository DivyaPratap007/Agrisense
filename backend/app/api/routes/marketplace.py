from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from PIL import Image
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.marketplace import Message, Order, OrderItem, Product, Review
from app.models.user import User
from app.schemas.marketplace import (
    FarmerReviewsResponse,
    MessageCreate,
    MessageResponse,
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
    ReviewCreate,
    ReviewResponse,
)


router = APIRouter(prefix="/marketplace", tags=["marketplace"])
PRODUCT_UPLOAD_DIR = settings.backend_dir / "uploads" / "products"


def require_role(user: User, role: str) -> None:
    if user.role != role:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"{role.title()} access required")


def product_query():
    return select(Product).options(joinedload(Product.farmer))


def order_query():
    return (
        select(Order)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items).joinedload(OrderItem.product).joinedload(Product.farmer),
            joinedload(Order.reviews),
        )
        .order_by(Order.created_at.desc())
    )


def user_can_access_order(user: User, order: Order) -> bool:
    if user.role == "admin" or order.customer_id == user.id:
        return True
    return any(item.product.farmer_id == user.id for item in order.items)


def attach_product_ratings(db: Session, products: list[Product]) -> list[ProductResponse]:
    ratings = {
        row.farmer_id: (float(row.avg_rating), int(row.review_count))
        for row in db.execute(
            select(Review.farmer_id, func.avg(Review.rating).label("avg_rating"), func.count(Review.id).label("review_count")).group_by(
                Review.farmer_id
            )
        )
    }
    responses = []
    for product in products:
        response = ProductResponse.model_validate(product)
        rating = ratings.get(product.farmer_id)
        if rating:
            response.avg_rating = round(rating[0], 1)
            response.review_count = rating[1]
        responses.append(response)
    return responses


@router.post("/products", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> ProductResponse:
    require_role(current_user, "farmer")
    product = Product(**payload.model_dump(), farmer_id=current_user.id)
    db.add(product)
    db.commit()
    db.refresh(product)
    product = db.scalars(product_query().where(Product.id == product.id)).one()
    return attach_product_ratings(db, [product])[0]


@router.get("/products", response_model=list[ProductResponse])
def list_products(
    crop_type: str | None = None,
    region: str | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    stmt = product_query().where(Product.is_available.is_(True), Product.quantity_kg > 0)
    if crop_type:
        crops = [item.strip() for item in crop_type.split(",") if item.strip()]
        stmt = stmt.where(Product.crop_type.in_(crops))
    if region:
        stmt = stmt.where(Product.region == region)
    if min_price is not None:
        stmt = stmt.where(Product.price_per_kg >= min_price)
    if max_price is not None:
        stmt = stmt.where(Product.price_per_kg <= max_price)
    products = db.scalars(stmt.order_by(Product.created_at.desc())).unique().all()
    return attach_product_ratings(db, products)


@router.get("/products/mine", response_model=list[ProductResponse])
def my_products(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[ProductResponse]:
    require_role(current_user, "farmer")
    products = db.scalars(product_query().where(Product.farmer_id == current_user.id).order_by(Product.created_at.desc())).unique().all()
    return attach_product_ratings(db, products)


@router.get("/products/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)) -> ProductResponse:
    product = db.scalars(product_query().where(Product.id == product_id)).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return attach_product_ratings(db, [product])[0]


@router.put("/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductResponse:
    require_role(current_user, "farmer")
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    if product.farmer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can edit only your own listings")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(product, key, value)
    db.commit()
    product = db.scalars(product_query().where(Product.id == product_id)).one()
    return attach_product_ratings(db, [product])[0]


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> None:
    require_role(current_user, "farmer")
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    if product.farmer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can delete only your own listings")
    db.delete(product)
    db.commit()


@router.post("/products/{product_id}/image", response_model=ProductResponse)
def upload_product_image(
    product_id: int,
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductResponse:
    require_role(current_user, "farmer")
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    if product.farmer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can upload images only for your own listings")
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Upload must be an image")

    PRODUCT_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4()}.jpg"
    path = PRODUCT_UPLOAD_DIR / filename
    try:
        with Image.open(file.file) as image:
            image = image.convert("RGB")
            image.thumbnail((800, 800))
            image.save(path, "JPEG", quality=88, optimize=True)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image file") from exc

    product.image_url = str(request.base_url).rstrip("/") + f"/uploads/products/{filename}"
    db.commit()
    product = db.scalars(product_query().where(Product.id == product_id)).one()
    return attach_product_ratings(db, [product])[0]


@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> OrderResponse:
    require_role(current_user, "customer")
    requested = {item.product_id: item.quantity_kg for item in payload.items}
    products = db.scalars(product_query().where(Product.id.in_(requested.keys()))).unique().all()
    if len(products) != len(requested):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more products were not found")

    total = 0.0
    order_items = []
    for product in products:
        quantity = requested[product.id]
        if not product.is_available or product.quantity_kg < quantity:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Insufficient stock for {product.title}")
        product.quantity_kg -= quantity
        total += product.price_per_kg * quantity
        order_items.append(OrderItem(product_id=product.id, quantity_kg=quantity, price_per_kg=product.price_per_kg))

    order = Order(customer_id=current_user.id, total_amount=round(total, 2), items=order_items)
    db.add(order)
    db.commit()
    order = db.scalars(order_query().where(Order.id == order.id)).unique().one()
    response = OrderResponse.model_validate(order)
    response.has_review = bool(order.reviews)
    return response


@router.get("/orders", response_model=list[OrderResponse])
def list_orders(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[OrderResponse]:
    if current_user.role == "customer":
        stmt = order_query().where(Order.customer_id == current_user.id)
    elif current_user.role == "farmer":
        stmt = order_query().join(OrderItem).join(Product).where(Product.farmer_id == current_user.id)
    else:
        stmt = order_query()
    orders = db.scalars(stmt).unique().all()
    responses = []
    for order in orders:
        response = OrderResponse.model_validate(order)
        response.has_review = bool(order.reviews)
        responses.append(response)
    return responses


@router.put("/orders/{order_id}/status", response_model=OrderResponse)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OrderResponse:
    require_role(current_user, "farmer")
    order = db.scalars(order_query().where(Order.id == order_id)).unique().first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if not any(item.product.farmer_id == current_user.id for item in order.items):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can update only incoming orders")
    order.status = payload.status
    db.commit()
    order = db.scalars(order_query().where(Order.id == order_id)).unique().one()
    response = OrderResponse.model_validate(order)
    response.has_review = bool(order.reviews)
    return response


@router.delete("/orders/{order_id}", response_model=OrderResponse)
def cancel_order(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> OrderResponse:
    require_role(current_user, "customer")
    order = db.scalars(order_query().where(Order.id == order_id)).unique().first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can cancel only your orders")
    if order.status != "placed":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only placed orders can be cancelled")
    for item in order.items:
        item.product.quantity_kg += item.quantity_kg
    order.status = "cancelled"
    db.commit()
    order = db.scalars(order_query().where(Order.id == order_id)).unique().one()
    response = OrderResponse.model_validate(order)
    response.has_review = bool(order.reviews)
    return response


@router.post("/reviews", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
def create_review(payload: ReviewCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> ReviewResponse:
    require_role(current_user, "customer")
    order = db.scalars(order_query().where(Order.id == payload.order_id)).unique().first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.customer_id != current_user.id or order.status != "delivered":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Reviews are allowed after your delivered orders")
    if not any(item.product.farmer_id == payload.farmer_id for item in order.items):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Farmer is not part of this order")
    existing = db.scalar(select(Review).where(Review.order_id == order.id, Review.reviewer_id == current_user.id, Review.farmer_id == payload.farmer_id))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Review already submitted")
    review = Review(**payload.model_dump(), reviewer_id=current_user.id)
    db.add(review)
    db.commit()
    return db.scalars(
        select(Review).options(joinedload(Review.reviewer), joinedload(Review.farmer)).where(Review.id == review.id)
    ).one()


@router.get("/farmers/{farmer_id}/reviews", response_model=FarmerReviewsResponse)
def farmer_reviews(farmer_id: int, db: Session = Depends(get_db)) -> FarmerReviewsResponse:
    reviews = db.scalars(
        select(Review)
        .options(joinedload(Review.reviewer), joinedload(Review.farmer))
        .where(Review.farmer_id == farmer_id)
        .order_by(Review.created_at.desc())
    ).all()
    avg_rating = round(sum(review.rating for review in reviews) / len(reviews), 1) if reviews else None
    return FarmerReviewsResponse(farmer_id=farmer_id, avg_rating=avg_rating, review_count=len(reviews), reviews=reviews)


@router.post("/orders/{order_id}/messages", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def send_message(
    order_id: int,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    order = db.scalars(order_query().where(Order.id == order_id)).unique().first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if not user_can_access_order(current_user, order):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Order access required")
    message = Message(order_id=order_id, sender_id=current_user.id, content=payload.content)
    db.add(message)
    db.commit()
    return db.scalars(select(Message).options(joinedload(Message.sender)).where(Message.id == message.id)).one()


@router.get("/orders/{order_id}/messages", response_model=list[MessageResponse])
def list_messages(
    order_id: int,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MessageResponse]:
    order = db.scalars(order_query().where(Order.id == order_id)).unique().first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if not user_can_access_order(current_user, order):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Order access required")
    return db.scalars(
        select(Message)
        .options(joinedload(Message.sender))
        .where(Message.order_id == order_id)
        .order_by(Message.created_at.asc())
        .offset(offset)
        .limit(limit)
    ).all()
