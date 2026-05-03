from datetime import date, datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.marketplace import Order, OrderItem, Product, Review
from app.models.user import User


PRODUCTS = [
    ("Fresh Nashik Tomatoes", "Tomato", 28, 420, "Firm, ripe tomatoes suited for retail and kitchens.", "Nashik", "tomatoes"),
    ("Premium Basmati Paddy", "Rice", 44, 900, "Aromatic paddy from carefully managed fields.", "Punjab", "rice"),
    ("Golden Wheat Lot", "Wheat", 31, 760, "Cleaned wheat lot with consistent grain size.", "Punjab", "wheat"),
    ("Red Onion Bags", "Onion", 24, 640, "Dry red onions packed for wholesale dispatch.", "Nashik", "onions"),
    ("Sweet Corn Harvest", "Corn", 22, 360, "Tender corn harvested this week.", "Karnataka", "corn"),
    ("Green Chilli Crates", "Chilli", 52, 210, "Spicy green chilli sorted for restaurants.", "Karnataka", "chilli"),
    ("Roma Tomato Bulk", "Tomato", 26, 300, "Bulk tomato lot for sauce and processing.", "Karnataka", "tomatoes"),
    ("Sona Masuri Rice", "Rice", 39, 820, "Popular medium-grain rice from fresh harvest.", "Karnataka", "rice"),
    ("Durum Wheat Stock", "Wheat", 34, 530, "High-protein wheat for millers.", "Punjab", "wheat"),
    ("White Onion Crop", "Onion", 21, 480, "Mild white onions with strong shelf life.", "Nashik", "onions"),
    ("Yellow Maize Lot", "Corn", 20, 690, "Dried maize suitable for feed and food use.", "Punjab", "corn"),
    ("Byadgi Dry Chilli", "Chilli", 88, 120, "Color-rich dry chilli, graded and packed.", "Karnataka", "chilli"),
]


def get_or_create_user(db: Session, email: str, name: str, role: str) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user:
        return user
    user = User(email=email, name=name, role=role, hashed_password=hash_password("Password123"))
    db.add(user)
    db.flush()
    return user


def seed() -> None:
    with SessionLocal() as db:
        farmer = get_or_create_user(db, "farmer@agrisense.local", "Anaya Farms", "farmer")
        customer = get_or_create_user(db, "customer@agrisense.local", "Ravi Customer", "customer")

        if not db.scalar(select(Product).where(Product.farmer_id == farmer.id)):
            for title, crop, price, quantity, description, region, image_term in PRODUCTS:
                db.add(
                    Product(
                        farmer_id=farmer.id,
                        title=title,
                        crop_type=crop,
                        price_per_kg=price,
                        quantity_kg=quantity,
                        description=description,
                        region=region,
                        harvest_date=date(2026, 4, 20),
                        image_url=f"https://source.unsplash.com/800x600/?{image_term},farm",
                        is_available=True,
                    )
                )
            db.flush()

        products = db.scalars(select(Product).where(Product.farmer_id == farmer.id).limit(3)).all()
        if products and not db.scalar(select(Order).where(Order.customer_id == customer.id, Order.status == "delivered")):
            for index, product in enumerate(products, start=1):
                quantity = 10 + index * 2
                order = Order(
                    customer_id=customer.id,
                    total_amount=round(product.price_per_kg * quantity, 2),
                    status="delivered",
                    created_at=datetime.now(timezone.utc),
                )
                order.items.append(OrderItem(product_id=product.id, quantity_kg=quantity, price_per_kg=product.price_per_kg))
                db.add(order)
                db.flush()
                db.add(
                    Review(
                        order_id=order.id,
                        reviewer_id=customer.id,
                        farmer_id=farmer.id,
                        rating=5 if index != 2 else 4,
                        comment=["Great freshness and fast coordination.", "Good quality, packaging can improve.", "Reliable delivery and fair pricing."][index - 1],
                    )
                )

        db.commit()
        print("Marketplace seed data ready.")


if __name__ == "__main__":
    seed()
