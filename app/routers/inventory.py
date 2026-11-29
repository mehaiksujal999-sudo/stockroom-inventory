from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dsa.structures import StockMinHeap
from app.models import Product
from app.schemas import LowStockProductRead

router = APIRouter(prefix="/api/v1/inventory", tags=["Inventory"])


@router.get("/low-stock", response_model=list[LowStockProductRead])
def list_low_stock_products(db: Session = Depends(get_db)):
    products = db.scalars(
        select(Product).where(Product.quantity <= Product.reorder_level)
    ).all()

    # The heap returns the product with the smallest available quantity first.
    priority_queue: StockMinHeap[Product] = StockMinHeap()
    for product in products:
        priority_queue.push(product)

    result = []
    while not priority_queue.is_empty():
        product = priority_queue.pop()
        if product is not None:
            result.append(
                LowStockProductRead(
                    product_id=product.id,
                    sku=product.sku,
                    name=product.name,
                    quantity=product.quantity,
                    reorder_level=product.reorder_level,
                    shortage=max(0, product.reorder_level - product.quantity),
                )
            )
    return result
