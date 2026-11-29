from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db, get_write_db
from app.dsa.structures import OrderQueue
from app.models import Order
from app.schemas import OrderCreate, OrderRead, QueueProcessRead
from app.services.inventory import reserve_stock_for_order

router = APIRouter(prefix="/api/v1/orders", tags=["Orders"])


@router.post("", response_model=OrderRead, status_code=201)
def create_order(payload: OrderCreate, db: Session = Depends(get_write_db)):
    return reserve_stock_for_order(db, payload)


@router.get("", response_model=list[OrderRead])
def list_orders(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    statement = (
        select(Order)
        .options(selectinload(Order.items))
        .order_by(Order.created_at, Order.id)
        .limit(limit)
        .offset(offset)
    )
    return db.scalars(statement).all()


@router.get("/{order_id}", response_model=OrderRead)
def get_order(order_id: int, db: Session = Depends(get_db)):
    statement = select(Order).options(selectinload(Order.items)).where(Order.id == order_id)
    order = db.scalar(statement)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("/process-queue", response_model=QueueProcessRead)
def process_order_queue(
    max_orders: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_write_db),
):
    pending_orders = db.scalars(
        select(Order)
        .where(Order.status == "PENDING")
        .order_by(Order.created_at, Order.id)
        .limit(max_orders)
    ).all()

    # Rebuild the in-memory FIFO queue from persisted PENDING orders on each call.
    queue: OrderQueue[int] = OrderQueue()
    for order in pending_orders:
        queue.enqueue(order.id)

    processed_ids: list[int] = []
    while not queue.is_empty():
        order_id = queue.dequeue()
        if order_id is None:
            break
        order = db.get(Order, order_id)
        if order is not None and order.status == "PENDING":
            order.status = "COMPLETED"
            order.processed_at = datetime.now(timezone.utc)
            processed_ids.append(order_id)

    db.commit()
    return QueueProcessRead(processed_count=len(processed_ids), processed_order_ids=processed_ids)
