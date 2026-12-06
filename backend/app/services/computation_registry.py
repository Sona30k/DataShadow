from dataclasses import dataclass
from datetime import datetime, timezone
from time import perf_counter
from typing import Callable

from pydantic import BaseModel

from app.schemas.computations import (
    AgeGroupRequest,
    ExpenseRequest,
    IncomeBandRequest,
    OccupationOutput,
    OccupationRequest,
    RateOutput,
    RegionOutput,
    RegionRequest,
    RemoteError,
    RemoteResult,
    SavingsRequest,
    TaskDefinition,
)
from app.services import benchmark_computations as benchmarks


@dataclass(frozen=True)
class RegisteredTask:
    name: str
    description: str
    input_schema: type[BaseModel]
    handler: Callable
    output_schema: type[BaseModel]
    output_kind: str
    parameters: dict[str, list[str]]
    dataset_id: str = "synthetic-finance-v1"


REGISTRY = {
    "savings_benchmark": RegisteredTask(
        "Savings Benchmark",
        "Aggregate fictional savings rates.",
        SavingsRequest,
        benchmarks.savings,
        RateOutput,
        "rate",
        {},
    ),
    "expense_benchmark": RegisteredTask(
        "Expense Benchmark",
        "Aggregate fictional expense ratios.",
        ExpenseRequest,
        benchmarks.expenses,
        RateOutput,
        "rate",
        {},
    ),
    "occupation_benchmark": RegisteredTask(
        "Occupation Benchmark",
        "Fictional savings and expense statistics for an explicitly selected category.",
        OccupationRequest,
        benchmarks.occupation,
        OccupationOutput,
        "occupation",
        {"occupation_category": ["student", "salaried", "self_employed", "other"]},
    ),
    "regional_benchmark": RegisteredTask(
        "Regional Benchmark",
        "Fictional monthly expenses and category breakdowns in CU.",
        RegionRequest,
        benchmarks.region,
        RegionOutput,
        "region",
        {"region_category": ["demo_north", "demo_south", "demo_east", "demo_west"]},
    ),
    "income_band_benchmark": RegisteredTask(
        "Income Band Benchmark",
        "Synthetic savings and expense ratios by income band.",
        IncomeBandRequest,
        benchmarks.occupation,
        OccupationOutput,
        "occupation",
        {"income_band": ["below_2000", "2000_4000", "4000_6000", "6000_10000", "10000_plus"]},
        "synthetic-transform-v2",
    ),
    "age_group_benchmark": RegisteredTask(
        "Age Group Benchmark",
        "Synthetic savings and expense ratios by age group.",
        AgeGroupRequest,
        benchmarks.occupation,
        OccupationOutput,
        "occupation",
        {"age_group": ["under_18", "18_25", "26_40", "41_60", "61_plus"]},
        "synthetic-transform-v2",
    ),
}


def catalog():
    return [
        TaskDefinition(
            task_id=task_id,
            name=task.name,
            description=task.description,
            reason="Requires the server-owned synthetic reference dataset, which is not bundled in the frontend.",
            parameters=task.parameters,
            output_schema=task.output_kind,
            dataset=benchmarks.load_dataset(task.dataset_id)[0],
        )
        for task_id, task in REGISTRY.items()
    ]


def execute(request):
    start = perf_counter()
    task = REGISTRY[request.task_id]
    dataset, records = benchmarks.load_dataset(task.dataset_id)
    if dataset.id != task.dataset_id:
        raise ValueError("Reference dataset mismatch")
    parameters = request.parameters.model_dump()
    records = [r for r in records if all(r.get(key) == value for key, value in parameters.items())]
    enough = len(records) >= 4
    output = task.output_schema.model_validate(task.handler(records)) if enough else None
    return RemoteResult(
        task_id=request.task_id,
        status="completed" if enough else "unavailable",
        output=output,
        error=None
        if enough
        else RemoteError(
            code="INSUFFICIENT_DATA",
            message="At least four synthetic reference records are required.",
        ),
        server_duration_ms=(perf_counter() - start) * 1000,
        timestamp=datetime.now(timezone.utc).isoformat(),
        sample_size=len(records),
        dataset=dataset,
    )
