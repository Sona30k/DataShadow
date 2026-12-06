import { auditStore } from "../features/privacy-audit/auditStore";
import {
  isRemoteCatalog,
  isRemoteResult,
} from "../features/computation/remoteValidation";
import {
  validateTransmission,
  safeEndpoints,
  type GuardRequest,
} from "../features/transmission-guard/transmissionGuard";
import { activityStore } from "../features/network-activity/activityStore";
export const baseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
export class ApiFailure extends Error {
  constructor(
    public code: "HTTP" | "INVALID_RESPONSE" | "BLOCKED" | "NETWORK",
    message: string,
  ) {
    super(message);
  }
}
export function recordBlocked(request: GuardRequest) {
  const validation = validateTransmission(request);
  if (validation.ok) return validation;
  const endpoint =
    (Object.keys(safeEndpoints) as (keyof typeof safeEndpoints)[]).find(
      (k) => safeEndpoints[k] === request.endpoint,
    ) ?? "unregistered";
  auditStore.record("blocked", { guard: "blocked" });
  activityStore.start({
    id: crypto.randomUUID(),
    endpoint,
    method:
      request.method === "POST"
        ? "POST"
        : request.method === "GET"
          ? "GET"
          : "rejected",
    timestamp: new Date().toISOString(),
    classification: "blocked attempt",
    guard: "blocked",
    status: "blocked",
    requestBytes: 0,
    durationMs: 0,
    reason: validation.reason,
  });
  return validation;
}
/** Only this module calls fetch. Fixed registered paths; no caller-controlled URL. */
export async function controlledRequest(
  request: GuardRequest,
  signal?: AbortSignal,
) {
  const validation = recordBlocked(request);
  if (!validation.ok) throw new ApiFailure("BLOCKED", validation.reason);
  if (signal?.aborted) throw new Error("Request cancelled.");
  const auditEpoch = auditStore.epoch();
  if (validation.endpointId === "execute") {
    const meta = {
      taskId: validation.taskId,
      location: "REMOTE" as const,
      policy: request.plan?.version,
      fields: request.plan?.sourceFields,
    };
    auditStore.record("remoteSelected", meta);
    if (request.approval) auditStore.record("approved", meta);
    auditStore.record("permitted", {
      ...meta,
      guard: "permitted",
      approved: !!request.approval,
      bytes: new TextEncoder().encode(validation.body ?? "").byteLength,
    });
  }
  const id = crypto.randomUUID(),
    start = performance.now();
  activityStore.start({
    id,
    endpoint: validation.endpointId,
    taskId: validation.taskId,
    method: request.method as "GET" | "POST",
    timestamp: new Date().toISOString(),
    classification:
      validation.endpointId === "execute" ? "computation" : "operational",
    guard: "permitted",
    status: "pending",
    requestBytes: new TextEncoder().encode(validation.body ?? "").byteLength,
    durationMs: 0,
  });
  let httpStatus: number | undefined;
  let responseBytes: number | undefined;
  try {
    const response = await fetch(
      `${baseUrl}${safeEndpoints[validation.endpointId]}`,
      {
        method: request.method,
        ...(validation.body === undefined
          ? {}
          : {
              body: validation.body,
              headers: { "Content-Type": "application/json" },
            }),
        signal,
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      },
    );
    httpStatus = response.status;
    const raw = await response.text();
    responseBytes = new TextEncoder().encode(raw).byteLength;
    if (!response.ok)
      throw new ApiFailure(
        "HTTP",
        `Backend request failed (HTTP ${response.status}).`,
      );
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new ApiFailure(
        "INVALID_RESPONSE",
        "Invalid response from backend.",
      );
    }
    const valid =
      validation.endpointId === "health"
        ? !!data &&
          typeof data === "object" &&
          "status" in data &&
          data.status === "ok"
        : validation.endpointId === "catalog"
          ? isRemoteCatalog(data)
          : isRemoteResult(data, validation.taskId!);
    if (!valid)
      throw new ApiFailure(
        "INVALID_RESPONSE",
        "Invalid response from backend.",
      );
    if (signal?.aborted) throw new Error("Request cancelled.");
    const durationMs = performance.now() - start;
    if (
      validation.endpointId === "execute" &&
      isRemoteResult(data, validation.taskId!) &&
      data.status === "completed"
    )
      auditStore.record(
        "remoteCompleted",
        {
          taskId: validation.taskId,
          location: "REMOTE",
          durationMs,
          datasetVersion: data.dataset.version,
        },
        auditEpoch,
      );
    activityStore.finish(id, {
      status: "completed",
      httpStatus,
      responseBytes,
      durationMs,
    });
    return { data, responseBytes, clientDurationMs: durationMs };
  } catch (error) {
    activityStore.finish(id, {
      status: signal?.aborted ? "cancelled" : "failed",
      httpStatus,
      responseBytes,
      durationMs: performance.now() - start,
      reason: signal?.aborted
        ? "Request cancelled."
        : "Backend request failed.",
    });
    if (error instanceof ApiFailure) throw error;
    throw new Error(
      signal?.aborted ? "Request cancelled." : "Backend request failed.",
    );
  }
}
