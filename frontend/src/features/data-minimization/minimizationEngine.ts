import { remoteTaskRegistry } from "../computation/remoteTaskRegistry";
import type { RemoteTaskId } from "../computation/remoteTypes";
import { previewRequest } from "../computation/remoteValidation";
import {
  POLICY_VERSION,
  transform,
  type Lineage,
} from "./transformationRegistry";
export { POLICY_VERSION };
export const EXECUTE_ENDPOINT = "/api/computations/remote/execute";
export function minimizationPolicy(id: RemoteTaskId) {
  if (!Object.hasOwn(remoteTaskRegistry, id))
    throw new Error("Unsupported task.");
  const task = remoteTaskRegistry[id];
  const transformation =
    id === "income_band_benchmark"
      ? "income_band"
      : id === "age_group_benchmark"
        ? "age_group"
        : null;
  const sources =
    id === "income_band_benchmark"
      ? ["monthlyIncome"]
      : id === "age_group_benchmark"
        ? ["age"]
        : [];
  return {
    taskId: id,
    parameter: task.parameter,
    requiredParameters: task.parameter ? [task.parameter] : [],
    allowedParameterNames: task.parameter ? [task.parameter] : [],
    optionalTransformation:
      id === "occupation_benchmark" ? "occupation_group" : null,
    permittedSourceFields:
      id === "occupation_benchmark" ? ["occupation"] : sources,
    allowedValues: task.values,
    allowedType: "string",
    sources,
    transformation,
    approvalRequired: !!task.parameter,
    version: POLICY_VERSION,
  };
}
export interface TransmissionPlan {
  taskId: RemoteTaskId;
  body: string;
  bytes: number;
  parameters: unknown;
  endpoint: typeof EXECUTE_ENDPOINT;
  version: string;
  revision: string;
  lineage: Lineage[];
  sourceFields: string[];
}
export function minimize(
  id: RemoteTaskId,
  read: (field: string) => unknown,
  selected: unknown = {},
  revision: string = crypto.randomUUID(),
  deriveOccupation = false,
): TransmissionPlan {
  const policy = minimizationPolicy(id);
  let parameters = selected;
  const lineage: Lineage[] = [];
  let sourceFields = policy.sources;
  // Unknown supplied parameters must never be silently dropped.
  if (policy.transformation || deriveOccupation) {
    if (
      !selected ||
      typeof selected !== "object" ||
      Object.keys(selected).length
    )
      throw new Error("Unexpected parameters for a derived request.");
    if (deriveOccupation && id !== "occupation_benchmark")
      throw new Error("Transformation not permitted for this task.");
    const result = transform(policy.transformation ?? "occupation_group", read);
    lineage.push(result.lineage);
    sourceFields = result.lineage.sourceFields;
    parameters = { [policy.parameter!]: result.value };
  }
  const preview = previewRequest(id, parameters);
  return {
    taskId: id,
    body: preview.body,
    bytes: preview.bytes,
    parameters: preview.payload.parameters,
    endpoint: EXECUTE_ENDPOINT,
    version: POLICY_VERSION,
    revision,
    lineage,
    sourceFields,
  };
}
export const byteSize = (value: string) =>
  new TextEncoder().encode(value).byteLength;
export function payloadMetrics(
  taskId: RemoteTaskId,
  profile: Record<string, unknown>,
  plan: TransmissionPlan,
) {
  const populated = Object.keys(profile).filter(
    (k) => profile[k] !== "" && profile[k] !== null && profile[k] !== undefined,
  );
  const required = populated.filter((k) =>
    plan.sourceFields.includes(k),
  ).length;
  // Comparison only: never passed to any API client or retained in activity history.
  const baselineBytes = byteSize(
    JSON.stringify({ task_id: taskId, parameters: profile }),
  );
  return {
    populated: populated.length,
    required,
    excluded: populated.length - required,
    derived: plan.lineage.length,
    baselineBytes,
    minimizedBytes: byteSize(plan.body),
    reduction:
      baselineBytes === 0
        ? 0
        : ((baselineBytes - byteSize(plan.body)) / baselineBytes) * 100,
  };
}
