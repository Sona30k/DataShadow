import { connectivityManager } from "../../connectivity/connectivityManager";
import { DeferTaskButton } from "../../offline/DeferTaskButton";
import { evaluateExecution } from "../../decision-engine/decisionEngine";
import type {
  ExecutionSnapshot,
  OrchestratedExecution,
} from "../../decision-engine/types";
import { recordBlocked } from "../../../services/controlledApi";
import {
  approvalKey,
  transmissionApproved,
} from "../../decision-engine/approval";
import { useEffect, useRef, useState } from "react";
import { remoteTaskRegistry } from "../remoteTaskRegistry";
import { executeRemote, RemoteFailure } from "../remoteExecutor";
import { previewRequest } from "../remoteValidation";
import type {
  RemoteExecution,
  RemoteHistoryEntry,
  RemoteTask,
  RemoteTaskId,
} from "../remoteTypes";
import { RequestPreview } from "./RequestPreview";
import { RemoteComputationResults } from "./RemoteComputationResults";
export function RemoteTaskCard({
  taskId,
  catalog,
  onHistory,
}: {
  taskId: RemoteTaskId;
  catalog?: RemoteTask;
  onHistory: (entry: RemoteHistoryEntry) => void;
}) {
  const task = remoteTaskRegistry[taskId];
  const [approval, setApproval] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [execution, setExecution] = useState<RemoteExecution>();
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [availability, setAvailability] = useState<
    "unknown" | "available" | "unavailable"
  >("unknown");
  const pending = useRef<AbortController | null>(null);
  const version = useRef(0);
  const parameters = task.parameter ? { [task.parameter]: category } : {};
  useEffect(
    () => () => {
      version.current++;
      pending.current?.abort();
    },
    [],
  );
  const changeCategory = (value: string) => {
    version.current++;
    pending.current?.abort();
    pending.current = null;
    setRunning(false);
    setCategory(value);
    setApproval(null);
    setExecution(undefined);
    setError("");
  };
  const deferralSnapshot: ExecutionSnapshot = {
    taskId,
    localInputs: {},
    parameters,
    approval,
    capabilities: {
      webWorker: typeof Worker !== "undefined",
      mainThread: true,
    },
    connectivity: { browserOnline: navigator.onLine, backend: "unavailable" },
  };
  const deferralResult: OrchestratedExecution | undefined =
    availability === "unavailable" && error
      ? { decision: evaluateExecution(deferralSnapshot), status: "unavailable" }
      : undefined;
  useEffect(() => {
    const revoke = () => {
      version.current++;
      pending.current?.abort();
      pending.current = null;
      setRunning(false);
      setApproval(null);
      setExecution(undefined);
    };
    window.addEventListener("offline", revoke);
    window.addEventListener("online", revoke);
    return () => {
      window.removeEventListener("offline", revoke);
      window.removeEventListener("online", revoke);
    };
  }, []);
  const run = async () => {
    if (pending.current) return;
    let bytes: number;
    try {
      bytes = previewRequest(taskId, parameters).bytes;
    } catch {
      setError("Select an allowed category.");
      return;
    }
    if (!transmissionApproved(taskId, parameters, approval)) {
      recordBlocked({
        endpoint: "/api/computations/remote/execute",
        method: "POST",
        body: previewRequest(taskId, parameters).body,
        approval,
      });
      setError(
        "Approve transmission of the selected category before execution.",
      );
      return;
    }
    if (connectivityManager.getSnapshot().state === "OFFLINE") {
      setAvailability("unavailable");
      setError("Backend unavailable. Local computation remains usable.");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    const current = ++version.current;
    const started = performance.now();
    setRunning(true);
    setExecution(undefined);
    setError("");
    try {
      const result = await executeRemote(
        taskId,
        parameters,
        controller.signal,
        undefined,
        approval,
      );
      if (current !== version.current) return;
      setExecution(result);
      setAvailability("available");
      onHistory({
        id: crypto.randomUUID(),
        taskId,
        timestamp: result.result.timestamp,
        location: "REMOTE",
        method: "HTTP",
        durationMs: result.result.server_duration_ms,
        clientDurationMs: result.clientDurationMs,
        requestBytes: result.requestBytes,
        status: result.result.status,
      });
    } catch (caught) {
      if (current !== version.current) return;
      const failure =
        caught instanceof RemoteFailure
          ? caught
          : new RemoteFailure("NETWORK", "Remote computation failed.");
      setError(failure.message);
      if (failure.code === "NETWORK" || failure.code === "TIMEOUT")
        setAvailability("unavailable");
      onHistory({
        id: crypto.randomUUID(),
        taskId,
        timestamp: new Date().toISOString(),
        location: "REMOTE",
        method: "HTTP",
        durationMs: null,
        clientDurationMs: performance.now() - started,
        requestBytes: bytes,
        status: failure.code === "CANCELLED" ? "cancelled" : "failed",
      });
    } finally {
      if (current === version.current) {
        pending.current = null;
        setRunning(false);
      }
    }
  };
  return (
    <article className="panel remote-task" aria-label={task.name}>
      <span className="small-label">REMOTE · Backend server</span>
      <h3>{task.name}</h3>
      <p>{task.description}</p>
      <p className="muted">
        Requires the server-owned synthetic reference dataset, which is not
        bundled in the frontend.
      </p>
      <p>
        Reference:{" "}
        {catalog
          ? `${catalog.dataset.name} · ${catalog.dataset.version}`
          : "synthetic-finance-v1 · catalog not loaded"}
      </p>
      <p role="status">
        Backend:{" "}
        {running
          ? "request in progress"
          : availability === "unknown"
            ? catalog
              ? "catalog available; execution not yet checked"
              : "not yet checked"
            : availability}
      </p>
      {task.parameter ? (
        <label className="remote-selector">
          {task.parameter === "occupation_category"
            ? "Occupation category"
            : "Demonstration region"}
          <select
            value={category}
            onChange={(event) => changeCategory(event.target.value)}
          >
            <option value="">Select explicitly…</option>
            {task.values.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>Required parameters: none. No financial inputs are sent.</p>
      )}
      {task.parameter && (
        <p className="privacy-category">
          The selected category will be transmitted. Occupation may be sensitive
          and region may be personal; neither is guaranteed anonymous. This
          selector is independent of your profile.
        </p>
      )}
      <RequestPreview taskId={taskId} parameters={parameters} />
      {task.parameter && (
        <label className="approval-control">
          <input
            type="checkbox"
            checked={
              approval !== null && approval === approvalKey(taskId, parameters)
            }
            disabled={!approvalKey(taskId, parameters)}
            onChange={(event) => {
              version.current++;
              pending.current?.abort();
              pending.current = null;
              setRunning(false);
              setApproval(
                event.target.checked ? approvalKey(taskId, parameters) : null,
              );
              setExecution(undefined);
              setError("");
            }}
          />
          I approve transmitting this selected category for this task.
        </label>
      )}
      <div className="playground-actions">
        <button
          className="button primary"
          disabled={running || (!!task.parameter && !category)}
          onClick={() => void run()}
        >
          Run Remote Computation
        </button>
        {running && (
          <button
            className="button secondary"
            onClick={() => pending.current?.abort()}
          >
            Cancel request
          </button>
        )}
        {error && (
          <button className="button secondary" onClick={() => void run()}>
            Retry
          </button>
        )}
      </div>
      {running && <p role="status">Computing on the backend…</p>}
      {error && <p role="alert">{error}</p>}
      <DeferTaskButton snapshot={deferralSnapshot} result={deferralResult} />
      {execution && <RemoteComputationResults execution={execution} />}
    </article>
  );
}
