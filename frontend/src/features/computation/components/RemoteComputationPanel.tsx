import { MinimizationPanel } from "../../data-minimization/components/MinimizationPanel";
import { useEffect, useState } from "react";
import { fetchRemoteCatalog, RemoteFailure } from "../remoteExecutor";
import { remoteTaskIds } from "../remoteTaskRegistry";
import type { RemoteHistoryEntry, RemoteTask } from "../remoteTypes";
import { RemoteTaskCard } from "./RemoteTaskCard";
export function RemoteComputationPanel({
  onHistory,
  profile = {},
}: {
  profile?: Record<string, unknown>;
  onHistory: (entry: RemoteHistoryEntry) => void;
}) {
  const [catalog, setCatalog] = useState<RemoteTask[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!navigator.onLine) {
      setLoading(false);
      setError("Offline: catalog unavailable. Local tasks remain usable.");
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");
    fetchRemoteCatalog(controller.signal)
      .then((value) => {
        if (active) setCatalog(value);
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof RemoteFailure
              ? caught.message
              : "Catalog unavailable.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);
  return (
    <section aria-label="Remote Computation">
      <h2>Remote Computation · {remoteTaskIds.length} reference tasks</h2>
      <p className="memory-notice">
        Synthetic reference benchmarks only. No personalized comparisons. Only
        the task ID and explicitly selected allowlisted categories are sent
        after Run. Opening this section fetches the task catalog without profile
        data.
      </p>
      <p role="status">
        {loading
          ? "Loading remote task catalog…"
          : error || "Backend catalog available."}
      </p>
      <button
        className="button secondary"
        disabled={loading}
        onClick={() => setAttempt((value) => value + 1)}
      >
        Refresh catalog
      </button>
      <div className="remote-grid">
        {remoteTaskIds.map((taskId) =>
          taskId === "income_band_benchmark" ||
          taskId === "age_group_benchmark" ? (
            <MinimizationPanel
              key={taskId}
              fixedTask={taskId}
              profile={profile}
              onExecution={(result) => {
                if (result.remote)
                  onHistory({
                    id: crypto.randomUUID(),
                    taskId,
                    timestamp: result.remote.result.timestamp,
                    location: "REMOTE",
                    method: "HTTP",
                    durationMs: result.remote.result.server_duration_ms,
                    clientDurationMs: result.remote.clientDurationMs,
                    requestBytes: result.remote.requestBytes,
                    status: result.remote.result.status,
                  });
              }}
            />
          ) : (
            <RemoteTaskCard
              key={taskId}
              taskId={taskId}
              catalog={catalog.find((task) => task.task_id === taskId)}
              onHistory={onHistory}
            />
          ),
        )}
      </div>
    </section>
  );
}
