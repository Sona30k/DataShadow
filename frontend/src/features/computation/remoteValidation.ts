import { remoteTaskIds, remoteTaskRegistry } from "./remoteTaskRegistry";
import type {
  RemotePayload,
  RemoteResult,
  RemoteTask,
  RemoteTaskId,
} from "./remoteTypes";
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: Record<string, unknown>, keys: string[]) =>
  Object.keys(v).length === keys.length &&
  keys.every((k) => Object.hasOwn(v, k));
const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const text = (v: unknown) =>
  typeof v === "string" && v.length > 0 && v.length <= 500;
export function buildRemotePayload(
  taskId: RemoteTaskId,
  parameters: unknown = {},
): RemotePayload {
  if (!Object.hasOwn(remoteTaskRegistry, taskId) || !record(parameters))
    throw new Error("Invalid task parameters.");
  const task = remoteTaskRegistry[taskId];
  const key = task.parameter;
  if (
    !exact(parameters, key ? [key] : []) ||
    (key && !(task.values as readonly unknown[]).includes(parameters[key]))
  )
    throw new Error("Select an allowed category.");
  // Construct a fresh allowlisted object. Never spread caller-owned parameters.
  return {
    task_id: taskId,
    parameters: key ? { [key]: parameters[key] } : {},
  } as RemotePayload;
}
export function previewRequest(taskId: RemoteTaskId, parameters: unknown) {
  const payload = buildRemotePayload(taskId, parameters);
  const body = JSON.stringify(payload);
  return { payload, body, bytes: new TextEncoder().encode(body).byteLength };
}
function dataset(v: unknown): boolean {
  return (
    record(v) &&
    exact(v, ["id", "name", "version", "provenance", "synthetic"]) &&
    ["id", "name", "version", "provenance"].every((k) => text(v[k])) &&
    v.synthetic === true
  );
}
function stats(v: unknown, unit: string): boolean {
  return (
    record(v) &&
    exact(v, ["mean", "median", "q1", "q3", "unit"]) &&
    v.unit === unit &&
    ["mean", "median", "q1", "q3"].every((k) => finite(v[k])) &&
    Number(v.q1) <= Number(v.median) &&
    Number(v.median) <= Number(v.q3)
  );
}
export function isRemoteResult(
  v: unknown,
  taskId: RemoteTaskId,
): v is RemoteResult {
  if (
    !record(v) ||
    !exact(v, [
      "task_id",
      "status",
      "location",
      "output",
      "error",
      "server_duration_ms",
      "timestamp",
      "sample_size",
      "dataset",
    ]) ||
    v.task_id !== taskId ||
    v.location !== "REMOTE" ||
    !finite(v.server_duration_ms) ||
    v.server_duration_ms < 0 ||
    typeof v.timestamp !== "string" ||
    !Number.isFinite(Date.parse(v.timestamp)) ||
    !Number.isSafeInteger(v.sample_size) ||
    Number(v.sample_size) < 0 ||
    !dataset(v.dataset)
  )
    return false;
  if (v.status === "unavailable")
    return (
      v.output === null &&
      Number(v.sample_size) < 4 &&
      record(v.error) &&
      exact(v.error, ["code", "message"]) &&
      v.error.code === "INSUFFICIENT_DATA" &&
      text(v.error.message)
    );
  if (
    v.status !== "completed" ||
    v.error !== null ||
    Number(v.sample_size) < 4 ||
    !record(v.output)
  )
    return false;
  const o = v.output;
  if (taskId === "savings_benchmark" || taskId === "expense_benchmark")
    return (
      exact(o, ["kind", "metric", "statistics"]) &&
      o.kind === "rate" &&
      o.metric ===
        (taskId === "savings_benchmark" ? "savings_rate" : "expense_ratio") &&
      stats(o.statistics, "percent")
    );
  if (
    [
      "occupation_benchmark",
      "income_band_benchmark",
      "age_group_benchmark",
    ].includes(taskId)
  )
    return (
      exact(o, ["kind", "savings_rate", "expense_ratio"]) &&
      o.kind === "occupation" &&
      stats(o.savings_rate, "percent") &&
      stats(o.expense_ratio, "percent")
    );
  return (
    exact(o, ["kind", "monthly_expenses", "mean_expense_breakdown_cu"]) &&
    o.kind === "region" &&
    stats(o.monthly_expenses, "CU") &&
    record(o.mean_expense_breakdown_cu) &&
    exact(o.mean_expense_breakdown_cu, [
      "housing",
      "food",
      "transport",
      "other",
    ]) &&
    Object.values(o.mean_expense_breakdown_cu).every((n) => finite(n) && n >= 0)
  );
}
export function isRemoteCatalog(v: unknown): v is RemoteTask[] {
  return (
    Array.isArray(v) &&
    v.length === remoteTaskIds.length &&
    new Set(v.map((t) => (record(t) ? t.task_id : null))).size ===
      remoteTaskIds.length &&
    v.every((t) => {
      if (
        !record(t) ||
        !remoteTaskIds.includes(t.task_id as RemoteTaskId) ||
        !exact(t, [
          "task_id",
          "name",
          "description",
          "location",
          "reason",
          "parameters",
          "output_schema",
          "dataset",
        ])
      )
        return false;
      const definition = remoteTaskRegistry[t.task_id as RemoteTaskId];
      const key = definition.parameter;
      return (
        t.location === "REMOTE" &&
        ["name", "description", "reason"].every((k) => text(t[k])) &&
        t.output_schema === definition.output &&
        dataset(t.dataset) &&
        record(t.parameters) &&
        exact(t.parameters, key ? [key] : []) &&
        (!key ||
          (Array.isArray(t.parameters[key]) &&
            t.parameters[key].length === definition.values.length &&
            definition.values.every((value) =>
              (t.parameters as Record<string, string[]>)[key].includes(value),
            )))
      );
    })
  );
}
