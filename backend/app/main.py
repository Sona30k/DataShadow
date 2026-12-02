import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.health import router

# No docs or OpenAPI endpoints: Phase 1 exposes only two GET endpoints.
app = FastAPI(title="DataShadow API", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=[],
)
app.include_router(router)


@app.get("/")
def root() -> dict[str, str]:
    return {"service": "DataShadow API", "phase": "1", "health": "/api/health"}
