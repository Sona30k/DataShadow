import { remoteTaskIds, remoteTaskRegistry } from "../remoteTaskRegistry";
import type { RemoteTaskId } from "../remoteTypes";
export const dataset = {
  id: "synthetic-finance-v1",
  name: "Synthetic test reference",
  version: "1.0.0",
  provenance: "Fictional test fixture",
  synthetic: true,
};
export const statistics = {
  mean: 25,
  median: 25,
  q1: 17.5,
  q3: 32.5,
  unit: "percent",
};
export const catalog = remoteTaskIds.map((task_id) => {
  const task = remoteTaskRegistry[task_id];
  return {
    task_id,
    name: task.name,
    description: task.description,
    location: "REMOTE",
    reason: "Server-owned synthetic reference data",
    parameters: task.parameter ? { [task.parameter]: [...task.values] } : {},
    output_schema: task.output,
    dataset,
  };
});
export function result(task_id: RemoteTaskId = "savings_benchmark") {
  return {
    task_id,
    status: "completed",
    location: "REMOTE",
    output: [
      "occupation_benchmark",
      "income_band_benchmark",
      "age_group_benchmark",
    ].includes(task_id)
      ? {
          kind: "occupation",
          savings_rate: statistics,
          expense_ratio: statistics,
        }
      : task_id === "regional_benchmark"
        ? {
            kind: "region",
            monthly_expenses: { ...statistics, unit: "CU" },
            mean_expense_breakdown_cu: {
              housing: 10,
              food: 5,
              transport: 5,
              other: 5,
            },
          }
        : {
            kind: "rate",
            metric:
              task_id === "savings_benchmark"
                ? "savings_rate"
                : "expense_ratio",
            statistics,
          },
    error: null,
    server_duration_ms: 0.125,
    timestamp: "2026-12-03T10:00:00Z",
    sample_size: 12,
    dataset,
  };
}
export const response = (value: unknown) =>
  new Response(JSON.stringify(value), { status: 200 });
