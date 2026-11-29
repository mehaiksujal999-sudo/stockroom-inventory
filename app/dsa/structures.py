"""Small data-structure helpers used by the inventory API."""

from collections import deque
from heapq import heappop, heappush
from typing import Generic, TypeVar

T = TypeVar("T")


def index_products_by_id(products: list[T]) -> dict[int, T]:
    """Build a hash-map index for average O(1) product lookup by database ID."""
    return {int(product.id): product for product in products}


class OrderQueue(Generic[T]):
    """A FIFO queue backed by deque; enqueue/dequeue are O(1)."""

    def __init__(self) -> None:
        self._items: deque[T] = deque()

    def enqueue(self, item: T) -> None:
        self._items.append(item)

    def dequeue(self) -> T | None:
        return self._items.popleft() if self._items else None

    def is_empty(self) -> bool:
        return not self._items

    def __len__(self) -> int:
        return len(self._items)


class StockMinHeap(Generic[T]):
    """A min-heap that returns the lowest-stock product first."""

    def __init__(self) -> None:
        self._heap: list[tuple[int, str, int, T]] = []

    def push(self, product: T) -> None:
        # Name and ID make ties deterministic when two products have equal stock.
        heappush(
            self._heap,
            (int(product.quantity), str(product.name).casefold(), int(product.id), product),
        )

    def pop(self) -> T | None:
        return heappop(self._heap)[3] if self._heap else None

    def is_empty(self) -> bool:
        return not self._heap

    def __len__(self) -> int:
        return len(self._heap)
