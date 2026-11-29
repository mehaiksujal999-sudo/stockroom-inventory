"""Create a stationery shop with two weeks of sample orders in an empty database."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import Order, OrderItem, Product

# Quantities are the available balances after the sample orders were reserved.
CATALOG = [
    ("MUG-001", "Ceramic Coffee Mug", "350 ml ceramic mug with a satin glaze.", "249", 24, 5),
    ("NOTE-001", "A5 Notebook", "Sage linen hardcover with ruled pages.", "129", 40, 10),
    ("PEN-001", "Gel Pen", "Fine 0.5 mm black gel pen.", "35", 6, 10),
    ("BAG-001", "Canvas Tote Bag", "Natural cotton tote with reinforced handles.", "399", 3, 5),
    ("BOT-001", "Steel Water Bottle", "Insulated 750 ml steel bottle.", "699", 15, 4),
    ("LAMP-001", "Studio Desk Lamp", "Adjustable metal lamp in ochre.", "1499", 0, 3),
    ("BOX-001", "Shipping Box", "Small kraft mailer for dispatch.", "49", 56, 15),
    ("CLK-001", "Analog Desk Clock", "Compact cream clock with a silent sweep.", "599", 18, 4),
    ("POUCH-001", "Pencil Pouch", "Slim zippered stationery case.", "199", 21, 6),
]


def seed():
    Base.metadata.create_all(bind=engine)
    with SessionLocal.begin() as db:
        if db.scalar(select(Product.id).limit(1)) or db.scalar(select(Order.id).limit(1)):
            print("Existing inventory found. Skipping sample data.")
            return
        products = []
        for sku, name, description, price, balance, threshold in CATALOG:
            product = Product(sku=sku, name=name, description=description, price=Decimal(price),
                              quantity=balance, reorder_level=threshold)
            products.append(product)
            db.add(product)
        now = datetime.now(timezone.utc)
        for i, units in enumerate([5, 9, 3, 12, 7, 14, 6, 8, 14, 10, 19, 13, 23, 17]):
            product = products[i % len(products)]
            created = now - timedelta(days=13-i)
            pending = i >= 12
            order = Order(status="PENDING" if pending else "COMPLETED",
                          total_amount=product.price * units, created_at=created,
                          processed_at=None if pending else created + timedelta(hours=1))
            order.items.append(OrderItem(product=product, sku=product.sku, product_name=product.name,
                                         quantity=units, unit_price=product.price))
            db.add(order)
    print("Loaded 9 demo products and 14 sample orders.")


if __name__ == "__main__":
    seed()
