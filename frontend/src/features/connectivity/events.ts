import { auditStore, type AuditKind } from "../privacy-audit/auditStore";
import { useSyncExternalStore } from "react";
export type SessionEventKind =
  | "Connection lost"
  | "Connection restored"
  | "Backend unavailable"
  | "Health check failure"
  | "Remote task deferred"
  | "Deferred task reviewed"
  | "Deferred task executed"
  | "Deferred task cancelled";
export interface SessionEvent {
  id: string;
  kind: SessionEventKind;
  timestamp: string;
  taskId?: string;
}
let events: SessionEvent[] = [];
const listeners = new Set<() => void>();
export const sessionEvents = {
  getSnapshot: () => events,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  record: (kind: SessionEventKind, taskId?: string) => {
    const mapping: Record<SessionEventKind, AuditKind> = {
      "Connection lost": "lost",
      "Connection restored": "restored",
      "Backend unavailable": "unavailable",
      "Health check failure": "healthFailed",
      "Remote task deferred": "deferred",
      "Deferred task reviewed": "reviewed",
      "Deferred task executed": "deferredCompleted",
      "Deferred task cancelled": "deferredCancelled",
    };
    auditStore.record(mapping[kind], { taskId });
    events = [
      {
        id: crypto.randomUUID(),
        kind,
        timestamp: new Date().toISOString(),
        ...(taskId ? { taskId } : {}),
      },
      ...events,
    ].slice(0, 100);
    listeners.forEach((fn) => fn());
  },
  clear: () => {
    events = [];
    listeners.forEach((fn) => fn());
  },
};
export const useSessionEvents = () =>
  useSyncExternalStore(sessionEvents.subscribe, sessionEvents.getSnapshot);
