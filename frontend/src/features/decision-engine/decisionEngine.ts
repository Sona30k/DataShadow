import { validateTransmission } from "../transmission-guard/transmissionGuard";
import { classifyField } from "../classification/classifier";
import { isTaskId } from "../computation/taskRegistry";
import { extractRequiredFields, parseAmount } from "../computation/validation";
import { buildRemotePayload } from "../computation/remoteValidation";
import { remoteTaskRegistry } from "../computation/remoteTaskRegistry";
import type { RemoteTaskId } from "../computation/remoteTypes";
import { capabilityFor } from "./capabilityRegistry";
import { transmissionApproved } from "./approval";
import { applyDecisionPolicy } from "./decisionPolicy";
import type {
  DecisionContext,
  ExecutionDecision,
  ExecutionSnapshot,
  UnifiedTaskId,
} from "./types";
export function decisionContext(snapshot: ExecutionSnapshot): DecisionContext {
  const task = capabilityFor(snapshot.taskId);
  const base: DecisionContext = {
    inputs: [],
    capabilities: { ...snapshot.capabilities },
    connectivity: { ...snapshot.connectivity },
    remoteContract: "missing",
    categoryApproved: false,
  };
  if (!task) return base;
  if (isTaskId(snapshot.taskId)) {
    const input = extractRequiredFields(snapshot.taskId, snapshot.localInputs);
    base.inputs = Object.entries(input).map(([field, value]) => ({
      field,
      valid: parseAmount(value) !== null,
      category: classifyField(field, value).category,
    }));
  } else {
    const id = snapshot.taskId as RemoteTaskId;
    const parameter = remoteTaskRegistry[id].parameter;
    const params = snapshot.parameters;
    const value =
      params && typeof params === "object" && parameter
        ? (params as Record<string, unknown>)[parameter]
        : undefined;
    if (parameter)
      base.inputs = [
        {
          field: parameter,
          valid: typeof value === "string" && value !== "",
          category: classifyField(
            parameter === "occupation_category"
              ? "occupation"
              : parameter === "income_band"
                ? "monthlyIncome"
                : parameter === "age_group"
                  ? "age"
                  : "city",
            "synthetic",
          ).category,
        },
      ];
    if (snapshot.plan)
      base.inputs = [
        ...base.inputs,
        ...snapshot.plan.lineage.flatMap((l) =>
          l.sourceFields.map((field, i) => ({
            field,
            valid: true,
            category: l.sourceCategories[i],
          })),
        ),
      ];
    try {
      buildRemotePayload(id, params);
      base.remoteContract = "valid";
    } catch {
      base.remoteContract = "unauthorized";
    }
    if (
      (id === "income_band_benchmark" || id === "age_group_benchmark") &&
      !snapshot.plan
    )
      base.remoteContract = "unauthorized";
    if (snapshot.plan) {
      const guarded = validateTransmission({
        endpoint: snapshot.plan.endpoint,
        method: "POST",
        body: snapshot.plan.body,
        plan: snapshot.plan,
        approval: snapshot.approval,
      });
      base.categoryApproved = guarded.ok;
      if (
        !guarded.ok &&
        guarded.reason !== "Explicit approval is missing or stale."
      )
        base.remoteContract = "unauthorized";
    } else
      base.categoryApproved = transmissionApproved(
        id,
        params,
        snapshot.approval,
      );
  }
  return base;
}
export function evaluateExecution(
  snapshot: ExecutionSnapshot,
): ExecutionDecision {
  const start = performance.now();
  const task = capabilityFor(snapshot.taskId);
  const context = decisionContext(snapshot);
  const result = applyDecisionPolicy(task, context);
  if (snapshot.plan)
    result.trace.splice(
      Math.max(0, result.trace.length - 1),
      0,
      {
        rule: "Transformation lineage",
        status: "pass",
        description: `Kept local: ${snapshot.plan.sourceFields.join(", ") || "all profile fields"}. Applied: ${snapshot.plan.lineage.map((l) => l.transformationId).join(", ") || "field exclusion"}. Derived parameters remain personal or sensitive.`,
      },
      {
        rule: "Transmission Guard",
        status: context.categoryApproved ? "pass" : "fail",
        description: context.categoryApproved
          ? "Exact minimized payload, current policy and approval passed."
          : "Approval or transmission policy not satisfied.",
      },
    );
  return {
    ...result,
    id: crypto.randomUUID(),
    taskId: task ? (snapshot.taskId as UnifiedTaskId) : "unsupported",
    taskName: task?.name ?? "Unsupported task",
    timestamp: new Date().toISOString(),
    durationMs: performance.now() - start,
    inputs: context.inputs.map((input) => ({ ...input })),
    resources: [...(task?.serverResources ?? [])],
    permittedRemoteParameters:
      result.outcome === "REMOTE" ? [...(task?.remoteParameters ?? [])] : [],
    constraints: [...(task?.restrictions ?? [])],
    environment: {
      capabilities: context.capabilities,
      connectivity: context.connectivity,
    },
  };
}
