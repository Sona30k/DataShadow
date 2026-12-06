import { useCallback, useState } from "react";
import type {
  DecisionHistoryEntry,
  ExecutionDecision,
  OrchestratedExecution,
} from "./types";
export function useDecisionHistory() {
  const [history, setHistory] = useState<DecisionHistoryEntry[]>([]);
  const [count, setCount] = useState(0);
  const record = useCallback(
    (decision: ExecutionDecision, execution?: OrchestratedExecution) => {
      const entry: DecisionHistoryEntry = {
        id: decision.id,
        taskId: decision.taskId,
        taskName: decision.taskName,
        outcome: decision.outcome,
        reasons: [...decision.reasons],
        timestamp: decision.timestamp,
        durationMs: decision.durationMs,
        ...(execution
          ? {
              executionStatus: execution.status,
              actualMethod:
                execution.local?.metadata.method ??
                (execution.remote ? ("HTTP" as const) : undefined),
            }
          : {}),
      };
      setHistory((previous) => [entry, ...previous].slice(0, 50));
      setCount((previous) => previous + 1);
    },
    [],
  );
  return { history, count, record, clear: () => setHistory([]) };
}
