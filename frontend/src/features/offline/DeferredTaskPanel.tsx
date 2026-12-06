import { HybridPanel } from "../hybrid/HybridPanel";
import { useEffect, useState } from "react";
import { useConnectivity } from "../connectivity/useConnectivity";
import { deferredTasks, useDeferredTasks } from "./deferredTaskManager";
import { MinimizationPanel } from "../data-minimization/components/MinimizationPanel";
export function DeferredTaskPanel({
  profile,
}: {
  profile: Record<string, unknown>;
}) {
  const entries = useDeferredTasks(),
    connectivity = useConnectivity();
  const [review, setReview] = useState<{ id: string; revision: number } | null>(
    null,
  );
  useEffect(() => {
    if (connectivity.backend === "available") deferredTasks.recovered();
  }, [connectivity.backend]);
  const selected = entries.find(
    (e) => e.id === review?.id && e.status !== "CANCELLED",
  );
  return (
    <section className="deferred-tasks">
      <h1>Deferred Tasks</h1>
      <p>
        Session memory only; refresh loses this list. No payloads, source values
        or approvals are stored here. Reconnection only marks tasks for review.
      </p>
      <button
        className="button secondary"
        onClick={() => {
          setReview(null);
          deferredTasks.clear();
        }}
      >
        Clear deferred tasks
      </button>
      {entries.map((entry) => (
        <article className="panel" key={entry.id}>
          <h2>{entry.name}</h2>
          <p>
            {entry.status} · {new Date(entry.createdAt).toLocaleString()}
          </p>
          <p>
            {entry.reason} Required resource: {entry.resource}. Source field
            identifiers:{" "}
            {entry.sourceFields.join(", ") ||
              "None; choose any category again during review"}
            . Policy {entry.policyVersion}.
          </p>
          <button
            className="button secondary"
            disabled={["COMPLETED", "CANCELLED", "EXECUTING"].includes(
              entry.status,
            )}
            onClick={() => {
              if (deferredTasks.review(entry.id))
                setReview({
                  id: entry.id,
                  revision: (review?.revision ?? 0) + 1,
                });
            }}
          >
            Review deferred task
          </button>
          <button
            className="button secondary"
            disabled={["COMPLETED", "CANCELLED"].includes(entry.status)}
            onClick={() => {
              deferredTasks.cancel(entry.id);
              if (review?.id === entry.id) setReview(null);
            }}
          >
            Cancel deferred task
          </button>
        </article>
      ))}
      {!entries.length && <p>No deferred tasks.</p>}
      {selected && (
        <div className="panel">
          <h2>Review using current workspace</h2>
          <p>
            Generate a new proposal, review the exact body and give fresh
            approval. Execution still requires confirmed backend reachability.
          </p>
          {selected.hybridId ? (
            <HybridPanel
              key={`${selected.id}-${review!.revision}`}
              profile={profile}
              fixedWorkflow={selected.hybridId}
              deferredId={selected.id}
            />
          ) : (
            <MinimizationPanel
              key={`${selected.id}-${review!.revision}`}
              profile={profile}
              fixedTask={selected.taskId}
              deferredId={selected.id}
            />
          )}
        </div>
      )}
    </section>
  );
}
