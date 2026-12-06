import { auditStore } from "../../privacy-audit/auditStore";
import { DeferTaskButton } from "../../offline/DeferTaskButton";
import { deferredTasks } from "../../offline/deferredTaskManager";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  remoteTaskIds,
  remoteTaskRegistry,
} from "../../computation/remoteTaskRegistry";
import type { RemoteTaskId } from "../../computation/remoteTypes";
import { minimize, payloadMetrics } from "../minimizationEngine";
import { approvalBinding } from "../../transmission-guard/transmissionGuard";
import { classifyField } from "../../classification/classifier";
import { ExecutionOrchestrator } from "../../decision-engine/executionOrchestrator";
import type {
  ExecutionSnapshot,
  OrchestratedExecution,
} from "../../decision-engine/types";
import { DecisionResult } from "../../decision-engine/components/DecisionResult";
import { RemoteComputationResults } from "../../computation/components/RemoteComputationResults";
import { useBackendHealth } from "../../../hooks/useBackendHealth";
import { TransmissionGuardPlayground } from "../../transmission-guard/TransmissionGuardPlayground";
export function MinimizationPanel({
  profile,
  fixedTask,
  onExecution,
  deferredId,
}: {
  profile: Record<string, unknown>;
  fixedTask?: RemoteTaskId;
  deferredId?: string;
  onExecution?: (result: OrchestratedExecution) => void;
}) {
  const [selected, setSelected] = useState<RemoteTaskId>(
    "income_band_benchmark",
  );
  const taskId = fixedTask ?? selected,
    task = remoteTaskRegistry[taskId];
  const [category, setCategory] = useState("");
  const [deriveOccupation, setDeriveOccupation] = useState(false);
  const [revision, setRevision] = useState(0);
  const [generated, setGenerated] = useState<string | null>(null);
  const [approval, setApproval] = useState<string | null>(null);
  const [execution, setExecution] = useState<OrchestratedExecution>();
  const [running, setRunning] = useState(false);
  const health = useBackendHealth();
  const orchestrator = useRef<ExecutionOrchestrator | null>(null);
  const pending = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const derived =
    taskId === "income_band_benchmark" ||
    taskId === "age_group_benchmark" ||
    deriveOccupation;
  const sourceValue =
    taskId === "income_band_benchmark"
      ? profile.monthlyIncome
      : taskId === "age_group_benchmark"
        ? profile.age
        : deriveOccupation
          ? profile.occupation
          : undefined;
  const proposal = useMemo(() => {
    try {
      return {
        plan: minimize(
          taskId,
          () => sourceValue,
          derived ? {} : task.parameter ? { [task.parameter]: category } : {},
          crypto.randomUUID(),
          deriveOccupation,
        ),
      };
    } catch {
      return {
        error: deriveOccupation
          ? "Required source is invalid or the occupation mapping is ambiguous. Review Data Input or select an occupation category explicitly."
          : "Select an allowed category.",
      };
    }
    // Revision changes invalidate approval even if the transformed category is unchanged.
  }, [
    taskId,
    task.parameter,
    category,
    derived,
    deriveOccupation,
    sourceValue,
    revision,
  ]);
  const plan = proposal.plan;
  const binding = plan ? approvalBinding(plan.body, plan.revision) : null;
  const ready = !!plan && generated === plan.revision;
  const approved = ready && approval === binding;
  const current = useRef<ExecutionSnapshot>(null!);
  current.current = {
    taskId,
    localInputs: {},
    parameters: plan?.parameters ?? {},
    plan,
    approval: approved ? approval : null,
    capabilities: {
      webWorker: typeof Worker !== "undefined",
      mainThread: true,
    },
    connectivity: {
      browserOnline: health.connectivity.browserOnline,
      backend: health.status,
      state: health.connectivity.state,
      lastDurationMs: health.connectivity.lastDurationMs,
    },
  };
  useEffect(() => {
    orchestrator.current = new ExecutionOrchestrator();
    return () => {
      generation.current++;
      pending.current?.abort();
      orchestrator.current?.dispose();
      if (
        deferredId &&
        deferredTasks.getSnapshot().find((e) => e.id === deferredId)?.status ===
          "EXECUTING"
      )
        deferredTasks.cancel(deferredId);
    };
  }, [deferredId]);
  useEffect(() => {
    generation.current++;
    pending.current?.abort();
    pending.current = null;
    setRunning(false);
    setExecution(undefined);
    setApproval(null);
    setGenerated(null);
    if (deferredId) deferredTasks.interrupted(deferredId);
  }, [plan, deferredId]);
  useEffect(() => {
    if (
      health.connectivity.state === "OFFLINE" ||
      health.connectivity.state === "BACKEND_UNAVAILABLE"
    )
      setApproval(null);
  }, [health.connectivity.state]);
  const run = async () => {
    if (!ready || pending.current) return;
    if (deferredId && !deferredTasks.begin(deferredId)) return;
    const controller = new AbortController();
    pending.current = controller;
    const version = ++generation.current;
    setRunning(true);
    const result = await orchestrator.current!.execute(
      () => current.current,
      controller.signal,
    );
    if (version !== generation.current) return;
    setExecution(result);
    onExecution?.(result);
    if (deferredId) deferredTasks.finish(deferredId, result);
    setRunning(false);
    pending.current = null;
  };
  const metrics = plan ? payloadMetrics(taskId, profile, plan) : null;
  return (
    <section
      className="minimization-panel"
      aria-label={fixedTask ? `${task.name} minimization` : "Data Minimization"}
    >
      <div className="panel">
        <h2>{fixedTask ? task.name : "Data Minimization"}</h2>
        <p>
          Transform in browser memory, review the exact request, then approve.
          Synthetic benchmarks are not population statistics.
        </p>
        {!fixedTask && (
          <label>
            Remote task
            <select
              aria-label="Minimization task"
              value={taskId}
              onChange={(e) => {
                setSelected(e.target.value as RemoteTaskId);
                setCategory("");
                setDeriveOccupation(false);
              }}
            >
              {remoteTaskIds.map((id) => (
                <option key={id} value={id}>
                  {remoteTaskRegistry[id].name}
                </option>
              ))}
            </select>
          </label>
        )}
        {taskId === "occupation_benchmark" && (
          <label className="approval-control">
            <input
              type="checkbox"
              checked={deriveOccupation}
              onChange={(e) => setDeriveOccupation(e.target.checked)}
            />
            Propose a category from my occupation locally
          </label>
        )}
        {task.parameter && !derived && (
          <label>
            Explicit category
            <select
              aria-label="Minimization category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Select explicitly…</option>
              {task.values.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        )}
        <p>
          Required source fields:{" "}
          {plan?.sourceFields.join(", ") ||
            (taskId === "income_band_benchmark"
              ? "monthlyIncome"
              : taskId === "age_group_benchmark"
                ? "age"
                : "None; explicit category selection where required")}
          .
        </p>
        <p>
          Allowed outgoing parameter: {task.parameter ?? "None"}. All other
          profile fields stay local. Region is never inferred from your city.
        </p>
        {proposal.error && <p role="alert">Blocked: {proposal.error}</p>}
        <button
          className="button primary"
          disabled={!plan || running}
          onClick={() => {
            auditStore.record("transformed", {
              taskId,
              location: "LOCAL",
              fields: plan!.sourceFields,
              categories: plan!.lineage.flatMap((l) => l.sourceCategories),
              transformation:
                plan!.lineage[0]?.transformationId ?? "field_exclusion",
              policy: plan!.version,
              excluded: metrics?.excluded,
              transformed: metrics?.derived,
            });
            setGenerated(plan!.revision);
            setApproval(null);
            setExecution(undefined);
          }}
        >
          Generate Minimized Payload
        </button>
        <button
          className="button secondary"
          disabled={running}
          onClick={() => setRevision((v) => v + 1)}
        >
          Reset proposal and approval
        </button>
      </div>
      {ready && plan && (
        <>
          <section className="panel">
            <h3>Field treatment · kept local</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Original field",
                      "Sensitivity",
                      "Treatment",
                      "Original value",
                      "Transformation",
                      "Derived field / representation",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(profile).map((field) => {
                    const classification = classifyField(field, profile[field]);
                    const lineage = plan.lineage.find((l) =>
                      l.sourceFields.includes(field),
                    );
                    return (
                      <tr key={field}>
                        <td>{field}</td>
                        <td>{classification.category}</td>
                        <td>
                          {lineage ? "Transformed · kept local" : "Excluded"}
                        </td>
                        <td>
                          {classification.isEmpty
                            ? "Empty"
                            : "•••• (kept local)"}
                        </td>
                        <td>
                          {lineage?.transformationId ?? "field_exclusion"}
                        </td>
                        <td>
                          {lineage
                            ? `${lineage.derivedField}: ${(plan.parameters as Record<string, string>)[lineage.derivedField]} · ${lineage.derivedCategory}`
                            : "Not transmitted"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {plan.lineage.map((l) => (
              <p key={l.transformationId}>
                {l.reason} Policy {l.version}. Source sensitivity:{" "}
                {l.sourceCategories.join(", ")}. Derived data is not guaranteed
                anonymous.
              </p>
            ))}
          </section>
          {metrics && (
            <section className="panel">
              <h3>Payload comparison</h3>
              <p>
                {metrics.populated} populated profile fields ·{" "}
                {metrics.required} required original fields · {metrics.excluded}{" "}
                unrelated fields excluded · {metrics.derived} derived
                parameters.
              </p>
              <p>
                Hypothetical full-profile request:{" "}
                <strong>{metrics.baselineBytes} bytes</strong> (never sent).
                Actual minimized request:{" "}
                <strong>{metrics.minimizedBytes} bytes</strong>. Request-body
                byte reduction: {metrics.reduction.toFixed(2)}%.
              </p>
              <p>
                UTF-8 JSON bodies with the same task/parameters envelope;
                excludes headers and transport overhead. This is a size
                comparison, not a security or anonymity score.
              </p>
            </section>
          )}
          <section className="panel">
            <h3>Exact minimized request preview</h3>
            <pre className="request-body" data-testid="minimized-preview">
              {plan.body}
            </pre>
            <p>
              {plan.bytes} UTF-8 bytes · {plan.endpoint} · policy {plan.version}
            </p>
            {task.parameter && (
              <label className="approval-control">
                <input
                  aria-label="Approve minimized transmission"
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => {
                    generation.current++;
                    pending.current?.abort();
                    pending.current = null;
                    setRunning(false);
                    if (deferredId) deferredTasks.interrupted(deferredId);
                    setExecution(undefined);
                    setApproval(e.target.checked ? binding : null);
                  }}
                />
                Approve Transmission — this exact payload and source revision
              </label>
            )}
            <p>
              {task.parameter
                ? approved
                  ? "Permitted for validation"
                  : "Awaiting approval"
                : "No personal parameters; field exclusion policy applies."}
            </p>
            <button
              className="button primary"
              disabled={running}
              onClick={() => void run()}
            >
              Validate and Execute
            </button>
            {execution?.error && (
              <button
                className="button secondary"
                disabled={running}
                onClick={() => void run()}
              >
                Retry minimized request
              </button>
            )}
            {running && (
              <button
                className="button secondary"
                onClick={() => pending.current?.abort()}
              >
                Cancel minimized request
              </button>
            )}
          </section>
        </>
      )}
      {execution && <DecisionResult decision={execution.decision} />}
      {execution?.error && <p role="alert">{execution.error}</p>}
      {!deferredId && (
        <DeferTaskButton snapshot={current.current} result={execution} />
      )}
      {execution?.remote && (
        <RemoteComputationResults execution={execution.remote} />
      )}
      {!fixedTask && <TransmissionGuardPlayground />}
    </section>
  );
}
