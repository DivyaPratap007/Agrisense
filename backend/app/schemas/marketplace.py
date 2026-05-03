from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class UserSummary(BaseModel):
    id: int
    name: str
    role: str

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    crop_type: str = Field(min_length=2, max_length=80)
    price_per_kg: float = Field(gt=0)
    quantity_kg: float = Field(gt=0)
    description: str | None = Field(default=None, max_length=2000)
    region: str = Field(min_length=2, max_length=120)
    harvest_date: date | None = None
    image_url: str | None = None
    is_available: bool = True


class ProductUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    crop_type: str | None = Field(default=None, min_length=2, max_length=80)
    price_per_kg: float | None = Field(default=None, gt=0)
    quantity_kg: float | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=2000)
    region: str | None = Field(default=None, min_length=2, max_length=120)
    harvest_date: date | None = None
    image_url: str | None = None
    is_available: bool | None = None


class ProductResponse(BaseModel):
    id: int
    farmer_id: int
    farmer: UserSummary
    title: str
    crop_type: str
    price_per_kg: float
    quantity_kg: float
    description: str | None
    region: str
    harvest_date: date | None
    image_url: str | None
    is_available: bool
    created_at: datetime
    avg_rating: float | None = None
    review_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class OrderCreateItem(BaseModel):
    product_id: int
    quantity_kg: float = Field(gt=0)


class OrderCreate(BaseModel):
    items: list[OrderCreateItem] = Field(min_length=1)


class OrderStatusUpdate(BaseModel):
    status: str = Field(pattern="^(confirmed|dispatched|delivered)$")


class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    quantity_kg: float
    price_per_kg: float
    product: ProductResponse

    model_config = ConfigDict(from_attributes=True)


class OrderResponse(BaseModel):
    id: int
    customer_id: int
    customer: UserSummary
    total_amount: float
    status: str
    created_at: datetime
    items: list[OrderItemResponse]
    has_review: bool = False

    model_config = ConfigDict(from_attributes=True)


class ReviewCreate(BaseModel):
    order_id: int
    farmer_id: int
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)


class ReviewResponse(BaseModel):
    id: int
    order_id: int
    reviewer_id: int
    reviewer: UserSummary
    farmer_id: int
    farmer: UserSummary
    rating: int
    comment: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FarmerReviewsResponse(BaseModel):
    farmer_id: int
    avg_rating: float | None
    review_count: int
    reviews: list[ReviewResponse]


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class MessageResponse(BaseModel):
    id: int
    order_id: int
    sender_id: int
    sender: UserSummary
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
