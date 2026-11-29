from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Order, Product
from app.schemas import DashboardSummaryRead

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryRead)
def dashboard_summary(db: Session = Depends(get_db)):
    products = db.scalars(select(Product)).all()
    product_count = len(products)
    total_units = sum(product.quantity for product in products)
    low_stock_count = sum(1 for product in products if product.quantity <= product.reorder_level)
    inventory_value = sum(
        (product.price * product.quantity for product in products), Decimal("0.00")
    )
    pending_orders_count = db.scalar(
        select(func.count(Order.id)).where(Order.status == "PENDING")
    ) or 0

    return DashboardSummaryRead(
        product_count=product_count,
        total_units=total_units,
        low_stock_count=low_stock_count,
        pending_orders_count=pending_orders_count,
        inventory_value=inventory_value,
    )
