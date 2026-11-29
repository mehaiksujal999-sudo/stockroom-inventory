from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.dsa.structures import index_products_by_id
from app.models import Product
from app.schemas import OrderCreate


def reserve_stock_for_order(db: Session, payload: OrderCreate):
    """Validate an order, reserve stock, and create its order record atomically.

    Repeated product IDs are combined before checking availability, preventing
    two separate lines from accidentally reserving more stock than is available.
    """
    requested: dict[int, int] = {}
    for item in payload.items:
        requested[item.product_id] = requested.get(item.product_id, 0) + item.quantity

    products = db.scalars(select(Product).where(Product.id.in_(requested.keys()))).all()
    products_by_id = index_products_by_id(products)

    missing_ids = [product_id for product_id in requested if product_id not in products_by_id]
    if missing_ids:
        raise HTTPException(status_code=404, detail=f"Product(s) not found: {missing_ids}")

    for product_id, required_quantity in requested.items():
        product = products_by_id[product_id]
        if product.quantity < required_quantity:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Insufficient stock for {product.name} (SKU {product.sku}). "
                    f"Available: {product.quantity}; requested: {required_quantity}."
                ),
            )

    # Import here to keep this service focused on inventory validation.
    from app.models import Order, OrderItem

    order = Order(status="PENDING", total_amount=Decimal("0.00"))
    total = Decimal("0.00")
    for product_id, required_quantity in requested.items():
        product = products_by_id[product_id]
        product.quantity -= required_quantity
        total += product.price * required_quantity
        order.items.append(
            OrderItem(
                product=product,
                product_name=product.name,
                sku=product.sku,
                quantity=required_quantity,
                unit_price=product.price,
            )
        )

    order.total_amount = total
    db.add(order)
    try:
        db.commit()
        db.refresh(order)
    except Exception:
        db.rollback()
        raise
    return order
