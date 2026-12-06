import { DeferTaskButton } from "../../offline/DeferTaskButton";
import { MinimizationPanel } from "../../data-minimization/components/MinimizationPanel";
import { useEffect, useRef, useState } from "react";
import { useBackendHealth } from "../../../hooks/useBackendHealth";
import { fieldLabels, isTaskId } from "../../computation/taskRegistry";
import { remoteTaskRegistry } from "../../computation/remoteTaskRegistry";
import { ComputationResults } from "../../computation/components/ComputationResults";
import { RemoteComputationResults } from "../../computation/components/RemoteComputationResults";
import { RequestPreview } from "../../computation/components/RequestPreview";
import type { ComputationInput } from "../../computation/types";
import type { RemoteTaskId } from "../../computation/remoteTypes";
import { capabilityFor, unifiedTaskIds } from "../capabilityRegistry";
import { ExecutionOrchestrator } from "../executionOrchestrator";
import { approvalKey } from "../approval";
import type { useDecisionHistory } from "../decisionHistory";
import type {
  BrowserCapabilities,
  ExecutionDecision,
  ExecutionSnapshot,
  OrchestratedExecution,
} from "../types";
import { DecisionResult } from "./DecisionResult";
import { DecisionSimulator } from "./DecisionSimulator";
export function detectCapabilities(): BrowserCapabilities {
  return {
    webWorker: typeof Worker !== "undefined",
    mainThread:
      typeof BigInt === "function" && typeof performance.now === "function",
  };
}
export function AutomaticExecutionPanel({
  localInputs,
  profile = {},
  history,
}: {
  localInputs: ComputationInput;
  profile?: Record<string, unknown>;
  history: ReturnType<typeof useDecisionHistory>;
}) {
  const [selected, setSelected] = useState("monthlySavings");
  const [category, setCategory] = useState("");
  const [approval, setApproval] = useState<string | null>(null);
  const [decision, setDecision] = useState<ExecutionDecision>();
  const [execution, setExecution] = useState<OrchestratedExecution>();
  const [running, setRunning] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const health = useBackendHealth();
  const [backend, setBackend] = useState(health.status);
  const orchestrator = useRef<ExecutionOrchestrator | null>(null);
  const controller = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const task = capabilityFor(selected)!;
  const remote = !isTaskId(selected)
    ? remoteTaskRegistry[selected as RemoteTaskId]
    : undefined;
  const parameters = remote?.parameter ? { [remote.parameter]: category } : {};
  const capabilities = detectCapabilities();
  const snapshot = useRef<ExecutionSnapshot>(null!);
  snapshot.current = {
    taskId: selected,
    localInputs,
    parameters,
    approval,
    capabilities,
    connectivity: {
      browserOnline: online,
      backend,
      state: health.connectivity.state,
      lastDurationMs: health.connectivity.lastDurationMs,
    },
  };
  useEffect(() => {
    orchestrator.current = new ExecutionOrchestrator();
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      generation.current++;
      controller.current?.abort();
      orchestrator.current?.dispose();
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    setBackend(health.status);
    if (
      health.connectivity.state === "OFFLINE" ||
      health.connectivity.state === "BACKEND_UNAVAILABLE"
    )
      setApproval(null);
  }, [health.status, health.connectivity.state]);
  useEffect(() => {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    setRunning(false);
    setDecision(undefined);
    setExecution(undefined);
  }, [localInputs.monthlyIncome, localInputs.monthlyExpenses]);
  const invalidate = () => {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    setRunning(false);
    setDecision(undefined);
    setExecution(undefined);
    setApproval(null);
  };
  const evaluate = () => {
    const next = orchestrator.current!.evaluate(snapshot.current);
    setDecision(next);
    history.record(next);
  };
  const execute = async () => {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    const version = ++generation.current;
    setRunning(true);
    setExecution(undefined);
    const result = await orchestrator.current!.execute(
      () => snapshot.current,
      abort.signal,
    );
    if (version !== generation.current) return;
    setDecision(result.decision);
    setExecution(result);
    setBackend(result.decision.environment.connectivity.backend);
    history.record(result.decision, result);
    controller.current = null;
    setRunning(false);
  };
  if (
    selected === "income_band_benchmark" ||
    selected === "age_group_benchmark"
  )
    return (
      <section aria-label="Automatic Execution">
        <label>
          Computation task
          <select
            aria-label="Computation task"
            value={selected}
            onChange={(e) => {
              invalidate();
              setSelected(e.target.value);
            }}
          >
            {unifiedTaskIds.map((id) => (
              <option key={id} value={id}>
                {capabilityFor(id)!.name}
              </option>
            ))}
          </select>
        </label>
        <MinimizationPanel
          key={selected}
          profile={profile}
          fixedTask={selected}
          onExecution={(result) => history.record(result.decision, result)}
        />
      </section>
    );
  return (
    <section aria-label="Automatic Execution">
      <h2>Automatic Execution · Recommended</h2>
      <p>
        Choose a computation; deterministic browser-side rules select its route.
        Evaluation never executes a benchmark. Health checks contain no profile
        data.
      </p>
      <section className="panel content-card">
        <h3>Environment</h3>
        <div className="status-grid">
          <div><span className="small-label">Browser</span><strong>{online ? "Online" : "Offline"}</strong></div>
          <div><span className="small-label">Backend</span><strong>{backend}</strong></div>
          <div><span className="small-label">Web Worker</span><strong>{capabilities.webWorker ? "Available" : "Unavailable"}</strong></div>
          <div><span className="small-label">Fallback</span><strong>{capabilities.mainThread ? "Available" : "Unavailable"}</strong></div>
        </div>
        <p className="sr-only">
          Browser indicator: {online ? "online" : "offline"} (advisory) · Backend: {backend}
        </p>
        <div className="action-group"><button
          className="button secondary"
          onClick={() => { setDecision(undefined); health.retry(); }}
          disabled={health.status === "checking"}
        >Check backend availability</button></div>
      </section>
      <section className="panel content-card automatic-task">
        <label className="form-group">
          Computation task
          <select
            aria-label="Computation task"
            value={selected}
            onChange={(event) => {
              invalidate();
              setSelected(event.target.value);
              setCategory("");
            }}
          >
            {unifiedTaskIds.map((id) => (
              <option key={id} value={id}>
                {capabilityFor(id)!.name}
              </option>
            ))}
          </select>
        </label>
        <p>{task.description}</p>
        <p className="supporting-text">Required inputs: {task.requiredFields.map((field) => fieldLabels[field as keyof typeof fieldLabels] ?? field).join(", ") || "None"}</p>
        <p className="supporting-text">
          Required resources:{" "}
          {task.serverResources.join(", ") || "Browser only"}
        </p>
        <p className="supporting-text">
          Input fields used locally:{" "}
          {isTaskId(selected)
            ? task.requiredFields
                .map((field) => fieldLabels[field as keyof typeof fieldLabels] ?? field)
                .join(", ")
            : "None"}.
          Unrelated profile fields are excluded. Unauthorized remote fields are
          blocked, not transformed.
        </p>
        {remote?.parameter && (
          <>
            <label className="form-group">
              {remote.parameter === "occupation_category"
                ? "Automatic occupation category"
                : "Automatic demonstration region"}
              <select
                aria-label={
                  remote.parameter === "occupation_category"
                    ? "Automatic occupation category"
                    : "Automatic demonstration region"
                }
                value={category}
                onChange={(event) => {
                  invalidate();
                  setCategory(event.target.value);
                }}
              >
                <option value="">Select explicitly…</option>
                {remote.values.map((value) => (
                  <option value={value} key={value}>
                    {value.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Categories may be personal or sensitive. Approval applies only to
              this exact task and payload; changing either clears it.
            </p>
          </>
        )}
        {remote && (
          <RequestPreview
            taskId={selected as RemoteTaskId}
            parameters={parameters}
          />
        )}
        {remote?.parameter && (
          <label className="approval-control">
            <input
              type="checkbox"
              checked={
                approval !== null &&
                approval === approvalKey(selected as RemoteTaskId, parameters)
              }
              disabled={!approvalKey(selected as RemoteTaskId, parameters)}
              onChange={(event) => {
                generation.current++;
                controller.current?.abort();
                controller.current = null;
                setRunning(false);
                setDecision(undefined);
                setExecution(undefined);
                setApproval(
                  event.target.checked
                    ? approvalKey(selected as RemoteTaskId, parameters)
                    : null,
                );
              }}
            />
            I approve transmitting this selected category for this task.
          </label>
        )}
        <div className="action-group">
          <button
            className="button secondary"
            disabled={running}
            onClick={evaluate}
          >
            Evaluate Execution
          </button>
          <button
            className="button primary"
            disabled={running}
            onClick={() => void execute()}
          >
            Execute Automatically
          </button>
          {running && (
            <button
              className="button secondary"
              onClick={() => controller.current?.abort()}
            >
              Cancel automatic execution
            </button>
          )}
          {execution?.error && (
            <button className="button secondary" onClick={() => void execute()}>
              Retry automatic execution
            </button>
          )}
        </div>
      </section>
      {running && <p role="status">Checking the current plan and executing…</p>}
      {decision && <DecisionResult decision={decision} />}
      {execution?.error && <p role="alert">{execution.error}</p>}
      <DeferTaskButton snapshot={snapshot.current} result={execution} />
      {execution?.local && <ComputationResults results={[execution.local]} />}
      {execution?.remote && (
        <RemoteComputationResults execution={execution.remote} />
      )}
      <section className="panel content-card decision-history">
        <h2>Decision history</h2>
        <p>
          Last 50 decisions in session memory; no input values, request bodies
          or outputs. {history.count} decisions this session.
        </p>
        <button className="button secondary" onClick={history.clear}>
          Clear Decision History
        </button>
        {history.history.length ? (
          <div className="table-scroll">
            <table>
              <caption className="sr-only">Decision history</caption>
              <thead>
                <tr>
                  {[
                    "Task / decision ID",
                    "Decision",
                    "Reasons",
                    "Time",
                    "Decision duration",
                    "Execution / actual method",
                  ].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.history.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {entry.taskName}
                      <br />
                      {entry.id}
                    </td>
                    <td>{entry.outcome}</td>
                    <td>{entry.reasons.join(", ")}</td>
                    <td>{new Date(entry.timestamp).toLocaleString()}</td>
                    <td>{entry.durationMs.toFixed(3)} ms</td>
                    <td>
                      {entry.executionStatus ?? "Not requested"} ·{" "}
                      {entry.actualMethod ?? "Not measured"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No decision history.</p>
        )}
      </section>
      <DecisionSimulator />
    </section>
  );
}
