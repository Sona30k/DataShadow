import type { HybridId } from "../hybrid/hybridEngine";
import { useSyncExternalStore } from "react";
import type { RemoteTaskId } from "../computation/remoteTypes";
import { remoteTaskRegistry } from "../computation/remoteTaskRegistry";
import { previewRequest } from "../computation/remoteValidation";
import {
  minimizationPolicy,
  POLICY_VERSION,
} from "../data-minimization/minimizationEngine";
import { validateTransmission } from "../transmission-guard/transmissionGuard";
import type {
  ExecutionSnapshot,
  OrchestratedExecution,
} from "../decision-engine/types";
import { sessionEvents } from "../connectivity/events";
export type DeferredStatus =
  | "DEFERRED"
  | "READY_FOR_REVIEW"
  | "BLOCKED"
  | "EXECUTING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";
export interface DeferredTask {
  id: string;
  hybridId?: HybridId;
  taskId: RemoteTaskId;
  name: string;
  createdAt: string;
  status: DeferredStatus;
  reason: string;
  resource: string;
  policyVersion: string;
  sourceFields: string[];
}
let entries: DeferredTask[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
export function mayDefer(
  snapshot: ExecutionSnapshot,
  result: OrchestratedExecution,
) {
  if (
    result.decision.taskId !== snapshot.taskId ||
    result.decision.outcome === "BLOCKED"
  )
    return false;
  if (
    !(
      result.decision.outcome === "UNAVAILABLE" &&
      result.decision.reasons.includes("BACKEND_UNAVAILABLE")
    ) &&
    !(
      result.decision.outcome === "REMOTE" &&
      result.status === "failed" &&
      /unavailable|timed out/i.test(result.error ?? "")
    )
  )
    return false;
  try {
    return validateTransmission({
      endpoint: "/api/computations/remote/execute",
      method: "POST",
      body: previewRequest(snapshot.taskId as RemoteTaskId, snapshot.parameters)
        .body,
      approval: snapshot.approval,
      plan: snapshot.plan,
    }).ok;
  } catch {
    return false;
  }
}
export const deferredTasks = {
  getSnapshot: () => entries,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  defer(
    snapshot: ExecutionSnapshot,
    result: OrchestratedExecution,
    hybridId?: HybridId,
  ) {
    if (!mayDefer(snapshot, result))
      throw Error("Only authorized unavailable tasks may be deferred.");
    const taskId = snapshot.taskId as RemoteTaskId;
    const existing = entries.find(
      (e) =>
        e.taskId === taskId &&
        e.hybridId === hybridId &&
        !["COMPLETED", "CANCELLED"].includes(e.status),
    );
    if (existing) return existing.id;
    if (entries.length >= 50)
      throw Error("Clear deferred tasks before adding more.");
    const entry: DeferredTask = {
      id: crypto.randomUUID(),
      taskId,
      ...(hybridId ? { hybridId } : {}),
      name: remoteTaskRegistry[taskId].name,
      createdAt: new Date().toISOString(),
      status: "DEFERRED",
      reason:
        "Backend connectivity required; fresh review and approval required.",
      resource: "Server-owned synthetic reference dataset",
      policyVersion: POLICY_VERSION,
      sourceFields: [...minimizationPolicy(taskId).permittedSourceFields],
    };
    entries = [entry, ...entries];
    emit();
    sessionEvents.record("Remote task deferred", taskId);
    return entry.id;
  },
  recovered() {
    let changed = false;
    entries = entries.map((e) => {
      if (e.status === "DEFERRED") {
        changed = true;
        return { ...e, status: "READY_FOR_REVIEW" };
      }
      return e;
    });
    if (changed) emit();
  },
  review(id: string) {
    const entry = entries.find((e) => e.id === id);
    if (
      !entry ||
      ["EXECUTING", "COMPLETED", "CANCELLED"].includes(entry.status)
    )
      return false;
    entries = entries.map((e) =>
      e.id === id
        ? {
            ...e,
            status:
              e.policyVersion === POLICY_VERSION
                ? "READY_FOR_REVIEW"
                : "BLOCKED",
          }
        : e,
    );
    emit();
    sessionEvents.record("Deferred task reviewed", entry.taskId);
    return entry.policyVersion === POLICY_VERSION;
  },
  begin(id: string) {
    const entry = entries.find((e) => e.id === id);
    if (
      !entry ||
      !["READY_FOR_REVIEW", "FAILED", "BLOCKED"].includes(entry.status) ||
      entry.policyVersion !== POLICY_VERSION
    )
      return false;
    entries = entries.map((e) =>
      e.id === id ? { ...e, status: "EXECUTING" } : e,
    );
    emit();
    return true;
  },
  finish(id: string, result: OrchestratedExecution) {
    const entry = entries.find((e) => e.id === id);
    if (entry?.status !== "EXECUTING") return;
    const status: DeferredStatus =
      result.status === "completed"
        ? "COMPLETED"
        : result.status === "blocked"
          ? "BLOCKED"
          : result.status === "cancelled"
            ? "CANCELLED"
            : result.status === "unavailable"
              ? "DEFERRED"
              : "FAILED";
    entries = entries.map((e) => (e.id === id ? { ...e, status } : e));
    emit();
    if (status === "COMPLETED")
      sessionEvents.record("Deferred task executed", entry.taskId);
  },
  interrupted(id: string) {
    entries = entries.map((e) =>
      e.id === id && e.status === "EXECUTING" ? { ...e, status: "BLOCKED" } : e,
    );
    emit();
  },
  cancel(id: string) {
    const entry = entries.find((e) => e.id === id);
    if (!entry || ["COMPLETED", "CANCELLED"].includes(entry.status)) return;
    entries = entries.map((e) =>
      e.id === id ? { ...e, status: "CANCELLED" } : e,
    );
    emit();
    sessionEvents.record("Deferred task cancelled", entry.taskId);
  },
  clear() {
    entries = [];
    emit();
  },
};
export const useDeferredTasks = () =>
  useSyncExternalStore(deferredTasks.subscribe, deferredTasks.getSnapshot);
