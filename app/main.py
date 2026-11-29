from contextlib import asynccontextmanager

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.engine import Engine

from app.database import Base, engine
from app.routers import dashboard, inventory, orders, products


def create_app(database_engine: Engine = engine) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        Base.metadata.create_all(bind=database_engine)
        yield

    application = FastAPI(
        title="Stockroom Inventory API",
        description=(
            "A small-business inventory backend with product management, stock adjustments, "
            "orders, FIFO processing, and low-stock alerts."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    application.include_router(products.router)
    application.include_router(orders.router)
    application.include_router(inventory.router)
    application.include_router(dashboard.router)

    static = Path(__file__).parent / "static"
    application.mount("/static", StaticFiles(directory=static), name="static")

    @application.get("/", include_in_schema=False)
    def home(request: Request):
        if "text/html" in request.headers.get("accept", ""):
            return FileResponse(static / "index.html")
        return api_info()

    @application.get("/api/v1", tags=["Health"])
    def api_info():
        return {
            "message": "Inventory Management API is running",
            "docs": "/docs",
            "api_prefix": "/api/v1",
        }

    @application.get("/health", tags=["Health"])
    def health():
        return {"status": "ok"}

    return application


app = create_app()
