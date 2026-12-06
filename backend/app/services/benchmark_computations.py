import json
from pathlib import Path
from statistics import mean

from app.schemas.computations import (
    DatasetInfo,
    OccupationOutput,
    RateOutput,
    RegionOutput,
    Statistics,
)

DATASET_PATH = Path(__file__).resolve().parents[1] / "data" / "reference_dataset.json"


def load_dataset(dataset_id="synthetic-finance-v1"):
    paths = {
        "synthetic-finance-v1": DATASET_PATH,
        "synthetic-transform-v2": DATASET_PATH.with_name("transformation_dataset.json"),
    }
    path = paths[dataset_id]
    data = json.loads(path.read_text())
    return DatasetInfo.model_validate(data["metadata"]), data["records"]


def percentile(values: list[float], proportion: float) -> float:
    """Linear interpolation at (n - 1) * p (Hyndman-Fan type 7)."""
    ordered = sorted(values)
    if not ordered:
        raise ValueError("Empty reference sample")
    position = (len(ordered) - 1) * proportion
    index = int(position)
    return ordered[index] + (ordered[min(index + 1, len(ordered) - 1)] - ordered[index]) * (
        position - index
    )


def statistics(values, unit):
    return Statistics(
        mean=round(mean(values), 2),
        median=round(percentile(values, 0.5), 2),
        q1=round(percentile(values, 0.25), 2),
        q3=round(percentile(values, 0.75), 2),
        unit=unit,
    )


def rates(records, savings):
    return [
        ((row["monthly_income"] - row["monthly_expenses"]) if savings else row["monthly_expenses"])
        / row["monthly_income"]
        * 100
        for row in records
    ]


def savings(records):
    return RateOutput(metric="savings_rate", statistics=statistics(rates(records, True), "percent"))


def expenses(records):
    return RateOutput(
        metric="expense_ratio", statistics=statistics(rates(records, False), "percent")
    )


def occupation(records):
    return OccupationOutput(
        savings_rate=statistics(rates(records, True), "percent"),
        expense_ratio=statistics(rates(records, False), "percent"),
    )


def region(records):
    return RegionOutput(
        monthly_expenses=statistics([r["monthly_expenses"] for r in records], "CU"),
        mean_expense_breakdown_cu={
            key: round(mean(r["breakdown"][key] for r in records), 2)
            for key in ["housing", "food", "transport", "other"]
        },
    )
