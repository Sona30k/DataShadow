from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Occupation = Literal["student", "salaried", "self_employed", "other"]
Region = Literal["demo_north", "demo_south", "demo_east", "demo_west"]
TaskId = Literal[
    "savings_benchmark",
    "expense_benchmark",
    "occupation_benchmark",
    "regional_benchmark",
    "income_band_benchmark",
    "age_group_benchmark",
]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class EmptyParameters(StrictModel):
    pass


class OccupationParameters(StrictModel):
    occupation_category: Occupation


class RegionParameters(StrictModel):
    region_category: Region


class SavingsRequest(StrictModel):
    task_id: Literal["savings_benchmark"]
    parameters: EmptyParameters


class ExpenseRequest(StrictModel):
    task_id: Literal["expense_benchmark"]
    parameters: EmptyParameters


class OccupationRequest(StrictModel):
    task_id: Literal["occupation_benchmark"]
    parameters: OccupationParameters


class RegionRequest(StrictModel):
    task_id: Literal["regional_benchmark"]
    parameters: RegionParameters


IncomeBand = Literal["below_2000", "2000_4000", "4000_6000", "6000_10000", "10000_plus"]
AgeGroup = Literal["under_18", "18_25", "26_40", "41_60", "61_plus"]


class IncomeBandParameters(StrictModel):
    income_band: IncomeBand


class AgeGroupParameters(StrictModel):
    age_group: AgeGroup


class IncomeBandRequest(StrictModel):
    task_id: Literal["income_band_benchmark"]
    parameters: IncomeBandParameters


class AgeGroupRequest(StrictModel):
    task_id: Literal["age_group_benchmark"]
    parameters: AgeGroupParameters


RemoteRequest = Annotated[
    SavingsRequest
    | ExpenseRequest
    | OccupationRequest
    | RegionRequest
    | IncomeBandRequest
    | AgeGroupRequest,
    Field(discriminator="task_id"),
]


class Statistics(StrictModel):
    mean: float
    median: float
    q1: float
    q3: float
    unit: Literal["percent", "CU"]


class RateOutput(StrictModel):
    kind: Literal["rate"] = "rate"
    metric: Literal["savings_rate", "expense_ratio"]
    statistics: Statistics


class OccupationOutput(StrictModel):
    kind: Literal["occupation"] = "occupation"
    savings_rate: Statistics
    expense_ratio: Statistics


class Breakdown(StrictModel):
    housing: float
    food: float
    transport: float
    other: float


class RegionOutput(StrictModel):
    kind: Literal["region"] = "region"
    monthly_expenses: Statistics
    mean_expense_breakdown_cu: Breakdown


class DatasetInfo(StrictModel):
    id: str
    name: str
    version: str
    provenance: str
    synthetic: Literal[True] = True


class RemoteError(StrictModel):
    code: Literal["INSUFFICIENT_DATA"]
    message: str


class RemoteResult(StrictModel):
    task_id: TaskId
    status: Literal["completed", "unavailable"]
    location: Literal["REMOTE"] = "REMOTE"
    output: RateOutput | OccupationOutput | RegionOutput | None
    error: RemoteError | None = None
    server_duration_ms: float = Field(ge=0)
    timestamp: str
    sample_size: int = Field(ge=0)
    dataset: DatasetInfo


class TaskDefinition(StrictModel):
    task_id: TaskId
    name: str
    description: str
    location: Literal["REMOTE"] = "REMOTE"
    reason: str
    parameters: dict[str, list[str]]
    output_schema: Literal["rate", "occupation", "region"]
    dataset: DatasetInfo
