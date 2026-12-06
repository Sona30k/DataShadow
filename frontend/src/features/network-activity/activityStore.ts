import { useSyncExternalStore } from "react";
import type { RemoteTaskId } from "../computation/remoteTypes";
export interface Activity {
  id: string;
  endpoint: "health" | "catalog" | "execute" | "unregistered";
  taskId?: RemoteTaskId;
  method: "GET" | "POST" | "rejected";
  timestamp: string;
  classification: "operational" | "computation" | "blocked attempt";
  guard: "permitted" | "blocked";
  status: "pending" | "completed" | "failed" | "cancelled" | "blocked";
  httpStatus?: number;
  requestBytes: number;
  responseBytes?: number;
  durationMs: number;
  reason?: string;
}
const initial = () => ({
  entries: [] as Activity[],
  initiated: 0,
  completed: 0,
  failed: 0,
  blocked: 0,
  computationBytes: 0,
});
let state = initial();
const pending = new Set<string>();
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((fn) => fn());
export const activityStore = {
  getSnapshot: () => state,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  clear: () => {
    pending.clear();
    state = initial();
    publish();
  },
  start: (entry: Activity) => {
    if (entry.status === "pending") pending.add(entry.id);
    state = {
      ...state,
      entries: [entry, ...state.entries].slice(0, 100),
      initiated: state.initiated + (entry.guard === "permitted" ? 1 : 0),
      blocked: state.blocked + (entry.guard === "blocked" ? 1 : 0),
      computationBytes:
        state.computationBytes +
        (entry.guard === "permitted" && entry.endpoint === "execute"
          ? entry.requestBytes
          : 0),
    };
    publish();
  },
  finish: (
    id: string,
    change: Partial<
      Pick<
        Activity,
        "status" | "httpStatus" | "responseBytes" | "durationMs" | "reason"
      >
    >,
  ) => {
    if (!pending.delete(id)) return;
    state = {
      ...state,
      entries: state.entries.map((e) =>
        e.id === id ? { ...e, ...change } : e,
      ),
      completed: state.completed + (change.status === "completed" ? 1 : 0),
      failed: state.failed + (change.status === "failed" ? 1 : 0),
    };
    publish();
  },
};
export const useActivity = () =>
  useSyncExternalStore(activityStore.subscribe, activityStore.getSnapshot);
