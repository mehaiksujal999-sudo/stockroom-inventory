def create_product(client, *, sku="MUG-001", name="Coffee Mug", quantity=10, reorder_level=3, price=25):
    response = client.post(
        "/api/v1/products",
        json={
            "sku": sku,
            "name": name,
            "description": "Test product",
            "price": price,
            "quantity": quantity,
            "reorder_level": reorder_level,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_create_and_search_product(client):
    product = create_product(client)
    assert product["sku"] == "MUG-001"
    assert product["quantity"] == 10

    response = client.get("/api/v1/products?search=mug")
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_stock_adjustment_cannot_make_quantity_negative(client):
    product = create_product(client, quantity=4)

    success = client.post(
        f"/api/v1/products/{product['id']}/stock",
        json={"delta": 3},
    )
    assert success.status_code == 200
    assert success.json()["quantity"] == 7

    failure = client.post(
        f"/api/v1/products/{product['id']}/stock",
        json={"delta": -20},
    )
    assert failure.status_code == 409


def test_order_reserves_stock_and_fifo_queue_processes_orders(client):
    product = create_product(client, quantity=20, reorder_level=4, price=12.50)

    first = client.post(
        "/api/v1/orders",
        json={"items": [{"product_id": product["id"], "quantity": 2}, {"product_id": product["id"], "quantity": 3}]},
    )
    second = client.post(
        "/api/v1/orders",
        json={"items": [{"product_id": product["id"], "quantity": 1}]},
    )
    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text
    assert first.json()["items"][0]["quantity"] == 5
    assert float(first.json()["total_amount"]) == 62.5

    updated_product = client.get(f"/api/v1/products/{product['id']}").json()
    assert updated_product["quantity"] == 14

    processed = client.post("/api/v1/orders/process-queue?max_orders=10")
    assert processed.status_code == 200
    assert processed.json()["processed_order_ids"] == [first.json()["id"], second.json()["id"]]

    first_after = client.get(f"/api/v1/orders/{first.json()['id']}").json()
    assert first_after["status"] == "COMPLETED"
    assert first_after["processed_at"] is not None


def test_low_stock_heap_returns_lowest_quantity_first(client):
    create_product(client, sku="A-1", name="Almost Out", quantity=1, reorder_level=5)
    create_product(client, sku="B-1", name="Running Low", quantity=3, reorder_level=5)
    create_product(client, sku="C-1", name="Healthy", quantity=20, reorder_level=5)

    response = client.get("/api/v1/inventory/low-stock")
    assert response.status_code == 200
    results = response.json()
    assert [item["name"] for item in results] == ["Almost Out", "Running Low"]


def test_order_rejects_insufficient_stock_without_changing_inventory(client):
    product = create_product(client, quantity=2)
    response = client.post(
        "/api/v1/orders",
        json={"items": [{"product_id": product["id"], "quantity": 3}]},
    )
    assert response.status_code == 409
    current = client.get(f"/api/v1/products/{product['id']}").json()
    assert current["quantity"] == 2


def test_dashboard_summary_reports_inventory_totals(client):
    create_product(client, sku="A-1", name="Item A", quantity=7, reorder_level=5, price=10)
    create_product(client, sku="B-1", name="Item B", quantity=2, reorder_level=3, price=20)

    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 200
    summary = response.json()
    assert summary["product_count"] == 2
    assert summary["total_units"] == 9
    assert summary["low_stock_count"] == 1
    assert float(summary["inventory_value"]) == 110.0
