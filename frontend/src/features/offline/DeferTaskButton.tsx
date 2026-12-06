import { useState } from "react";
import { deferredTasks, mayDefer } from "./deferredTaskManager";
import type {
  ExecutionSnapshot,
  OrchestratedExecution,
} from "../decision-engine/types";
export function DeferTaskButton({
  snapshot,
  result,
}: {
  snapshot: ExecutionSnapshot;
  result?: OrchestratedExecution;
}) {
  const [notice, setNotice] = useState("");
  if (!result || !mayDefer(snapshot, result)) return null;
  return (
    <div>
      <button
        className="button secondary"
        onClick={() => {
          try {
            deferredTasks.defer(snapshot, result);
            setNotice(
              "Task deferred in session memory. Open Deferred Tasks to review; nothing is sent automatically.",
            );
          } catch {
            setNotice(
              "Unable to defer. Clear old tasks or revalidate the current plan.",
            );
          }
        }}
      >
        Defer remote task
      </button>
      <p role="status">{notice}</p>
    </div>
  );
}
