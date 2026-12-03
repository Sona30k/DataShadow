import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.routes.computations import router as computations_router
from app.routes.health import router

# Interactive docs remain disabled.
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
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(router)
app.include_router(computations_router)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    # Never echo rejected values, nested keys, validation context or raw body.
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Invalid request. Use a supported task and only its allowed parameters."
        },
    )


@app.get("/")
def root() -> dict[str, str]:
    return {"service": "DataShadow API", "phase": "1", "health": "/api/health"}
