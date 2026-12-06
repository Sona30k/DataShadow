import { ExecutionOrchestrator } from "../decision-engine/executionOrchestrator";
import type {
  ExecutionSnapshot,
  ConnectivityStatus,
  OrchestratedExecution,
} from "../decision-engine/types";
import type { ComputationResult, TaskId } from "../computation/types";
import type {
  RemoteTaskId,
  RemoteResult,
  Statistics,
} from "../computation/remoteTypes";
import { isRemoteResult } from "../computation/remoteValidation";
import {
  minimize,
  payloadMetrics,
  type TransmissionPlan,
} from "../data-minimization/minimizationEngine";
import { auditStore } from "../privacy-audit/auditStore";
export const workflows = {
  personal_savings: {
    name: "Personalized Savings Benchmark",
    local: "savingsRate",
    remote: "savings_benchmark",
  },
  personal_expenses: {
    name: "Personalized Expense Benchmark",
    local: "expenseRatio",
    remote: "expense_benchmark",
  },
  personal_income: {
    name: "Income Band Financial Comparison",
    local: "financialSummary",
    remote: "income_band_benchmark",
  },
  personal_age: {
    name: "Age Group Financial Comparison",
    local: "financialSummary",
    remote: "age_group_benchmark",
  },
} as const satisfies Record<
  string,
  { name: string; local: TaskId; remote: RemoteTaskId }
>;
export type HybridId = keyof typeof workflows;
export type HybridStage =
  | "Ready"
  | "Running local computation"
  | "Awaiting approval"
  | "Running remote computation"
  | "Reconstructing result"
  | "Completed"
  | "Partial result"
  | "Blocked"
  | "Unavailable"
  | "Failed"
  | "Cancelled";
export interface HybridPlan {
  route: "HYBRID";
  id: HybridId;
  revision: string;
  local: ComputationResult;
  plan?: TransmissionPlan;
  source: unknown[];
  stage: HybridStage;
}
export interface Comparison {
  metric: string;
  local: number;
  mean: number;
  median: number;
  difference: number;
  relation: "above" | "below" | "equal to";
}
export interface HybridResult {
  stage: HybridStage;
  comparisons?: Comparison[];
  remote?: OrchestratedExecution;
  snapshot?: ExecutionSnapshot;
  message?: string;
}
const capabilities = () => ({
  webWorker: typeof Worker !== "undefined",
  mainThread: true,
});
export const requiredSource = (id: HybridId, p: Record<string, unknown>) => [
  p.monthlyIncome,
  p.monthlyExpenses,
  ...(id === "personal_age" ? [p.age] : []),
];
export function reconstruct(
  id: HybridId,
  local: ComputationResult,
  remote: RemoteResult,
): Comparison[] {
  const workflow = workflows[id];
  if (
    local.taskId !== workflow.local ||
    local.status !== "completed" ||
    !local.output ||
    !isRemoteResult(remote, workflow.remote) ||
    remote.status !== "completed"
  )
    throw Error("Incompatible or unavailable results.");
  const output = local.output;
  const rates =
    output.kind === "summary"
      ? [output.savingsRate, output.expenseRatio]
      : [output];
  const statistics: Statistics[] =
    remote.output.kind === "rate"
      ? [remote.output.statistics]
      : remote.output.kind === "occupation"
        ? [remote.output.savings_rate, remote.output.expense_ratio]
        : [];
  if (rates.length !== statistics.length) throw Error("Incompatible metrics.");
  return rates.map((rate, index) => {
    const stats = statistics[index];
    if (
      rate.kind !== "percentage" ||
      !Number.isSafeInteger(rate.basisPoints) ||
      stats.unit !== "percent" ||
      ![stats.mean, stats.median].every(Number.isFinite)
    )
      throw Error("Percentage comparison unavailable.");
    const value = rate.basisPoints / 100;
    // Local outputs already use the established integer basis-point rounding.
    const delta = value - stats.mean;
    if (!Number.isFinite(delta)) throw Error("Invalid comparison.");
    return {
      metric:
        id === "personal_expenses" || index === 1
          ? "Expense ratio"
          : "Savings rate",
      local: value,
      mean: stats.mean,
      median: stats.median,
      difference: Number(delta.toFixed(2)),
      relation:
        Math.abs(delta) < 0.005 ? "equal to" : delta > 0 ? "above" : "below",
    };
  });
}
export class HybridEngine {
  private busy = false;
  private completedRevision: string | null = null;
  constructor(private executor = new ExecutionOrchestrator()) {}
  async prepare(
    id: HybridId,
    profile: Record<string, unknown>,
    signal: AbortSignal,
    onStage: (s: HybridStage) => void = () => {},
  ): Promise<HybridPlan> {
    if (this.busy) throw Error("Workflow already running.");
    this.busy = true;
    try {
      onStage("Running local computation");
      const source = requiredSource(id, profile),
        revision = crypto.randomUUID();
      const workflow = workflows[id];
      const local = await this.executor.execute(
        () => ({
          taskId: workflow.local,
          localInputs: { monthlyIncome: source[0], monthlyExpenses: source[1] },
          parameters: {},
          approval: null,
          capabilities: capabilities(),
          connectivity: {
            browserOnline: false,
            backend: "unavailable",
            state: "OFFLINE",
          },
        }),
        signal,
      );
      if (!local.local)
        return {
          route: "HYBRID",
          id,
          revision,
          source,
          local: {
            taskId: workflow.local,
            status: "failed",
            error: {
              code: "VALIDATION",
              message: "Enter valid income and expenses in Data Input.",
            },
            metadata: {
              location: "LOCAL",
              method: "Main Thread",
              timestamp: new Date().toISOString(),
              durationMs: null,
              inputFields: [],
              inputSensitivity: [],
              derivedSensitivity: "SENSITIVE",
            },
          },
          stage: signal.aborted ? "Cancelled" : "Blocked",
        } as HybridPlan;
      const prepared: HybridPlan = {
        route: "HYBRID",
        id,
        revision,
        source,
        local: local.local,
        stage:
          local.status === "cancelled"
            ? "Cancelled"
            : local.status === "failed"
              ? "Failed"
              : local.status === "unavailable"
                ? "Unavailable"
                : "Ready",
      };
      if (prepared.stage !== "Ready") return prepared;
      try {
        prepared.plan = minimize(
          workflow.remote,
          (field) => profile[field],
          {},
          revision,
        );
        const metrics = payloadMetrics(workflow.remote, profile, prepared.plan);
        auditStore.record("transformed", {
          taskId: workflow.remote,
          location: "LOCAL",
          fields: prepared.plan.sourceFields,
          categories: prepared.plan.lineage.flatMap((l) => l.sourceCategories),
          transformation:
            prepared.plan.lineage[0]?.transformationId ?? "field_exclusion",
          policy: prepared.plan.version,
          excluded: metrics.excluded,
          transformed: metrics.derived,
        });
        if (prepared.plan.lineage.length) prepared.stage = "Awaiting approval";
      } catch {
        prepared.stage = "Blocked";
      }
      return prepared;
    } finally {
      this.busy = false;
    }
  }
  async execute(
    prepared: HybridPlan,
    read: () => {
      profile: Record<string, unknown>;
      revision: string;
      approval: string | null;
      connectivity: ConnectivityStatus;
    },
    signal: AbortSignal,
    onStage: (s: HybridStage) => void = () => {},
  ): Promise<HybridResult> {
    if (this.busy || this.completedRevision === prepared.revision)
      return { stage: "Blocked", message: "Workflow already running." };
    this.busy = true;
    const auditEpoch = auditStore.epoch();
    const valid = () => {
      const current = read();
      return (
        !signal.aborted &&
        current.revision === prepared.revision &&
        requiredSource(prepared.id, current.profile).every(
          (v, i) => v === prepared.source[i],
        )
      );
    };
    try {
      if (!prepared.plan || !valid())
        return {
          stage: signal.aborted ? "Cancelled" : "Blocked",
          message:
            "Inputs changed or the plan is invalid. Prepare a fresh comparison.",
        };
      const snapshot = (): ExecutionSnapshot => {
        if (!valid()) throw Error("Stale workflow.");
        const current = read(),
          plan = minimize(
            workflows[prepared.id].remote,
            (field) => current.profile[field],
            {},
            prepared.revision,
          );
        if (plan.body !== prepared.plan!.body) throw Error("Stale payload.");
        return {
          taskId: plan.taskId,
          localInputs: {},
          parameters: plan.parameters,
          plan,
          approval: current.approval,
          capabilities: capabilities(),
          connectivity: current.connectivity,
        };
      };
      onStage("Running remote computation");
      const remote = await this.executor.execute(snapshot, signal);
      if (!valid())
        return {
          stage: signal.aborted ? "Cancelled" : "Blocked",
          message: "Results discarded because the workflow changed.",
        };
      const current = snapshot();
      if (remote.status !== "completed" || !remote.remote)
        return {
          stage:
            remote.status === "blocked"
              ? "Blocked"
              : remote.status === "cancelled"
                ? "Cancelled"
                : remote.status === "unavailable" || remote.status === "failed"
                  ? "Partial result"
                  : "Failed",
          remote,
          snapshot: current,
          message:
            remote.status === "blocked"
              ? "Review and approve the exact payload."
              : "Local results remain available. The remote reference could not be obtained.",
        };
      onStage("Reconstructing result");
      let comparisons: Comparison[];
      try {
        comparisons = reconstruct(
          prepared.id,
          prepared.local,
          remote.remote.result,
        );
      } catch {
        return {
          stage: "Partial result",
          remote,
          snapshot: current,
          message:
            "A compatible percentage comparison is unavailable. Local results remain available; zero income has no defined ratio.",
        };
      }
      if (!valid()) return { stage: "Cancelled" };
      this.completedRevision = prepared.revision;
      auditStore.record(
        "reconstructed",
        {
          taskId: prepared.id,
          location: "HYBRID",
          fields: [
            "monthlyIncome",
            "monthlyExpenses",
            ...(prepared.id === "personal_age" ? ["age"] : []),
          ],
          categories: ["SENSITIVE"],
          datasetVersion: remote.remote.result.dataset.version,
        },
        auditEpoch,
      );
      return { stage: "Completed", comparisons, remote, snapshot: current };
    } catch {
      return {
        stage: signal.aborted ? "Cancelled" : "Failed",
        message:
          "Comparison could not complete. Prepare a fresh plan and retry.",
      };
    } finally {
      this.busy = false;
    }
  }
  dispose() {
    this.executor.dispose();
  }
}
