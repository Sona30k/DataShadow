import { findFieldRule } from "../classification/rules";
import { previewRequest } from "../computation/remoteValidation";
import { remoteTaskRegistry } from "../computation/remoteTaskRegistry";
import type { RemoteTaskId } from "../computation/remoteTypes";
import {
  EXECUTE_ENDPOINT,
  POLICY_VERSION,
  minimizationPolicy,
  type TransmissionPlan,
} from "../data-minimization/minimizationEngine";
import { transformationRegistry } from "../data-minimization/transformationRegistry";
export const safeEndpoints = {
  health: "/api/health",
  catalog: "/api/computations/remote/tasks",
  execute: EXECUTE_ENDPOINT,
} as const;
export function approvalBinding(
  body: string,
  revision = "",
  endpoint: string = EXECUTE_ENDPOINT,
  version = POLICY_VERSION,
) {
  return JSON.stringify({ body, endpoint, version, revision });
}
export interface GuardRequest {
  endpoint: string;
  method: string;
  body?: string;
  approval?: string | null;
  plan?: TransmissionPlan;
}
export type GuardResult =
  | {
      ok: true;
      endpointId: keyof typeof safeEndpoints;
      taskId?: RemoteTaskId;
      body?: string;
    }
  | { ok: false; reason: string };
export function validateTransmission(request: GuardRequest): GuardResult {
  const deny = (reason: string): GuardResult => ({ ok: false, reason });
  const endpointId = (
    Object.keys(safeEndpoints) as (keyof typeof safeEndpoints)[]
  ).find((k) => safeEndpoints[k] === request.endpoint);
  if (!endpointId) return deny("Unregistered destination.");
  if (endpointId !== "execute")
    return request.method === "GET" &&
      request.body === undefined &&
      !request.plan
      ? { ok: true, endpointId }
      : deny("Operational endpoints require bodyless GET requests.");
  if (request.method !== "POST")
    return deny("Computation endpoint requires POST.");
  try {
    const value: unknown = JSON.parse(request.body ?? "");
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.keys(value).length !== 2 ||
      !Object.hasOwn(value, "task_id") ||
      !Object.hasOwn(value, "parameters")
    )
      return deny("Unexpected request envelope.");
    const { task_id, parameters } = value as {
      task_id: RemoteTaskId;
      parameters: unknown;
    };
    if (
      typeof task_id !== "string" ||
      !Object.hasOwn(remoteTaskRegistry, task_id)
    )
      return deny("Unsupported task.");
    const canonical = previewRequest(task_id, parameters).body;
    if (canonical !== request.body)
      return deny("Payload is not the exact canonical request.");
    const policy = minimizationPolicy(task_id),
      plan = request.plan;
    if (
      plan &&
      (plan.body !== canonical ||
        plan.taskId !== task_id ||
        plan.endpoint !== request.endpoint ||
        plan.version !== POLICY_VERSION)
    )
      return deny("Stale or mismatched transmission plan.");
    const transformationId =
      policy.transformation ??
      (plan?.lineage.length ? policy.optionalTransformation : null);
    if (plan?.lineage.length && !transformationId)
      return deny("Transformation not permitted for this task.");
    if (transformationId) {
      if (!plan || !plan.revision || plan.lineage.length !== 1)
        return deny("Required transformation provenance is missing.");
      const lineage = plan.lineage[0],
        definition = transformationRegistry[transformationId];
      if (
        lineage.transformationId !== transformationId ||
        lineage.version !== POLICY_VERSION ||
        lineage.derivedField !== policy.parameter ||
        lineage.derivedCategory !== definition.sensitivity ||
        JSON.stringify(lineage.sourceFields) !==
          JSON.stringify(definition.sourceFields) ||
        JSON.stringify(plan.sourceFields) !==
          JSON.stringify(definition.sourceFields) ||
        lineage.sourceCategories.length !== definition.sourceFields.length ||
        lineage.sourceCategories.some(
          (c, i) => c !== findFieldRule(definition.sourceFields[i])?.category,
        )
      )
        return deny(
          "Transformation provenance or sensitivity policy rejected.",
        );
    }
    if (
      policy.approvalRequired &&
      request.approval !== approvalBinding(canonical, plan?.revision ?? "")
    )
      return deny("Explicit approval is missing or stale.");
    return { ok: true, endpointId, taskId: task_id, body: canonical };
  } catch {
    return deny("Request does not satisfy the registered contract.");
  }
}
