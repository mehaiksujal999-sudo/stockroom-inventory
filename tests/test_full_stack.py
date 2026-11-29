from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import create_app


def test_dashboard_and_modules_are_served_with_api(client):
    page = client.get("/", headers={"Accept": "text/html"})
    assert page.status_code == 200
    assert '/static/app.js' in page.text
    for asset in ("app.js", "views.js", "forms.js", "ui.js", "style.css", "assets/mug.webp"):
        assert client.get(f"/static/{asset}").status_code == 200
    assert client.get("/", headers={"Accept": "application/json"}).json()["api_prefix"] == "/api/v1"
    assert client.get("/health").json() == {"status": "ok"}


def test_order_keeps_price_snapshot_and_protects_product_history(client):
    response = client.post("/api/v1/products", json={
        "sku": "PAD-22", "name": "Paper pad", "price": "120.50", "quantity": 8, "reorder_level": 5
    })
    product_id = response.json()["id"]
    created = client.post("/api/v1/orders", json={"items": [{"product_id": product_id, "quantity": 4}]})
    assert created.status_code == 201
    assert client.get("/api/v1/inventory/low-stock").json()[0]["quantity"] == 4
    client.patch(f"/api/v1/products/{product_id}", json={"price": "75.00", "name": "Mini pad"})
    order = client.get(f"/api/v1/orders/{created.json()['id']}").json()
    assert order["items"][0]["product_name"] == "Paper pad"
    assert order["items"][0]["unit_price"] == "120.50"
    assert order["total_amount"] == "482.00"
    assert client.delete(f"/api/v1/products/{product_id}").status_code == 409
    assert client.post(f"/api/v1/products/{product_id}/stock", json={"delta": 7}).status_code == 200
    assert client.get("/api/v1/inventory/low-stock").json() == []


def test_simultaneous_orders_cannot_reserve_the_same_last_unit(tmp_path):
    # Independent SQLite connections model two people submitting at the same time.
    engine = create_engine(f"sqlite:///{tmp_path / 'race.db'}", connect_args={"check_same_thread": False})
    app = create_app(engine)

    def sessions():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = sessions
    try:
        with TestClient(app) as client:
            product = client.post("/api/v1/products", json={
                "sku": "LAST-1", "name": "Last item", "price": "1.00", "quantity": 1
            }).json()
            barrier = Barrier(2)

            def place_order():
                barrier.wait(timeout=10)
                payload = {"items": [{"product_id": product["id"], "quantity": 1}]}
                return client.post("/api/v1/orders", json=payload).status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                attempts = [pool.submit(place_order) for _ in range(2)]
                assert sorted(task.result() for task in attempts) == [201, 409]
            assert client.get("/api/v1/products").json()[0]["quantity"] == 0
            assert len(client.get("/api/v1/orders").json()) == 1
    finally:
        engine.dispose()
