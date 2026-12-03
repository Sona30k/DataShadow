from fastapi import APIRouter, HTTPException

from app.schemas.computations import RemoteRequest, RemoteResult, TaskDefinition
from app.services.computation_registry import catalog, execute

router = APIRouter(prefix="/api/computations/remote")


@router.get("/tasks", response_model=list[TaskDefinition])
def tasks():
    try:
        return catalog()
    except Exception:
        raise HTTPException(status_code=500, detail="Reference catalog unavailable.") from None


@router.post("/execute", response_model=RemoteResult)
def run(request: RemoteRequest):
    try:
        return execute(request)
    except Exception:
        raise HTTPException(status_code=500, detail="Remote computation failed.") from None
