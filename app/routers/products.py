from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db, get_write_db
from app.models import OrderItem, Product
from app.schemas import ProductCreate, ProductRead, ProductUpdate, StockAdjustment

router = APIRouter(prefix="/api/v1/products", tags=["Products"])


@router.get("", response_model=list[ProductRead])
def list_products(
    search: str | None = Query(default=None, min_length=1),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    statement = select(Product).order_by(Product.id).limit(limit).offset(offset)
    if search:
        term = f"%{search.strip()}%"
        statement = statement.where(or_(Product.name.ilike(term), Product.sku.ilike(term)))
    return db.scalars(statement).all()


@router.post("", response_model=ProductRead, status_code=201)
def create_product(payload: ProductCreate, db: Session = Depends(get_write_db)):
    product = Product(**payload.model_dump())
    db.add(product)
    try:
        db.commit()
        db.refresh(product)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A product with this SKU already exists")
    return product


@router.get("/{product_id}", response_model=ProductRead)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.patch("/{product_id}", response_model=ProductRead)
def update_product(product_id: int, payload: ProductUpdate, db: Session = Depends(get_write_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    updates = payload.model_dump(exclude_unset=True)
    for field in ("name", "price", "quantity", "reorder_level"):
        if field in updates and updates[field] is None:
            raise HTTPException(status_code=422, detail=f"{field} cannot be null")
    for field, value in updates.items():
        setattr(product, field, value)

    db.commit()
    db.refresh(product)
    return product


@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_write_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    has_order_history = db.scalar(
        select(OrderItem.id).where(OrderItem.product_id == product_id).limit(1)
    )
    if has_order_history is not None:
        raise HTTPException(status_code=409, detail="Cannot delete a product that appears in an order")
    db.delete(product)
    db.commit()
    return Response(status_code=204)


@router.post("/{product_id}/stock", response_model=ProductRead)
def adjust_stock(product_id: int, payload: StockAdjustment, db: Session = Depends(get_write_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    updated_quantity = product.quantity + payload.delta
    if updated_quantity < 0:
        raise HTTPException(
            status_code=409,
            detail=f"Stock cannot become negative. Current quantity: {product.quantity}.",
        )
    product.quantity = updated_quantity
    db.commit()
    db.refresh(product)
    return product
