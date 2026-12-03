import { useCallback, useEffect, useRef, useState } from "react";
import type { PersonalData } from "../../types/personal-data";
import { extractRequiredFields } from "./validation";
import { LocalWorkerClient } from "./workerClient";
import { taskRegistry, tasks } from "./taskRegistry";
import type { ComputationResult, HistoryEntry, TaskId } from "./types";
export function useLocalComputations(data: PersonalData) {
  const client = useRef<LocalWorkerClient | null>(null);
  const currentData = useRef(data);
  currentData.current = data;
  const generation = useRef(0);
  const [results, setResults] = useState<
    Partial<Record<TaskId, ComputationResult>>
  >({});
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [executedCount, setExecutedCount] = useState(0);
  const [running, setRunning] = useState(false);
  const busy = useRef(false);
  const previous = useRef(data);
  useEffect(() => {
    client.current = new LocalWorkerClient();
    return () => {
      generation.current++;
      client.current?.dispose();
    };
  }, []);
  const cancelPending = useCallback(() => {
    generation.current++;
    client.current?.cancelAll();
    busy.current = false;
    setRunning(false);
  }, []);
  useEffect(() => {
    const old = previous.current;
    previous.current = data;
    if (
      old.monthlyIncome === data.monthlyIncome &&
      old.monthlyExpenses === data.monthlyExpenses
    )
      return;
    cancelPending();
    setResults((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id]) =>
          taskRegistry[id as TaskId].requiredFields.every(
            (field) => old[field] === data[field],
          ),
        ),
      ),
    );
  }, [data, cancelPending]);
  const run = async (ids: readonly TaskId[]) => {
    if (busy.current || !client.current) return;
    busy.current = true;
    setRunning(true);
    const version = generation.current;
    const snapshot = currentData.current;
    for (const id of ids) {
      const result = await client.current.run(
        id,
        extractRequiredFields(id, snapshot),
      );
      if (version !== generation.current) return;
      if (
        !taskRegistry[id].requiredFields.every(
          (field) => snapshot[field] === currentData.current[field],
        )
      )
        continue;
      setResults((current) => ({ ...current, [id]: result }));
      const { timestamp, location, method, durationMs } = result.metadata;
      setHistory((current) =>
        [
          {
            id: crypto.randomUUID(),
            taskId: id,
            timestamp,
            location,
            method,
            durationMs,
            status: result.status,
          },
          ...current,
        ].slice(0, 50),
      );
      if (durationMs !== null) setExecutedCount((count) => count + 1);
    }
    busy.current = false;
    setRunning(false);
  };
  const clearResults = () => {
    cancelPending();
    setResults({});
  };
  const addHistory = useCallback((entry: HistoryEntry) => {
    setHistory((current) => [entry, ...current].slice(0, 50));
  }, []);
  return {
    addHistory,
    results,
    history,
    executedCount,
    running,
    runTask: (id: TaskId) => run([id]),
    runAll: () => run(tasks.map((task) => task.id)),
    clearResults,
    clearHistory: () => setHistory([]),
    cancelPending,
  };
}
