import { baseUrl } from "../../services/api";
import {
  isRemoteCatalog,
  isRemoteResult,
  previewRequest,
} from "./remoteValidation";
import type { RemoteExecution, RemoteTaskId } from "./remoteTypes";
export class RemoteFailure extends Error {
  constructor(
    public code:
      | "NETWORK"
      | "TIMEOUT"
      | "CANCELLED"
      | "HTTP"
      | "INVALID_RESPONSE",
    message: string,
  ) {
    super(message);
  }
}
async function request(
  path: string,
  body: string | undefined,
  signal?: AbortSignal,
  timeoutMs = 8000,
) {
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const start = performance.now();
  try {
    const response = await fetch(`${baseUrl}/api/computations/remote/${path}`, {
      method: body === undefined ? "GET" : "POST",
      ...(body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body }),
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok)
      throw new RemoteFailure(
        "HTTP",
        `Backend request failed (HTTP ${response.status}).`,
      );
    const raw = await response.text();
    if (controller.signal.aborted) throw new Error("Aborted");
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new RemoteFailure(
        "INVALID_RESPONSE",
        "Invalid response from backend.",
      );
    }
    return {
      data,
      responseBytes: new TextEncoder().encode(raw).byteLength,
      clientDurationMs: performance.now() - start,
    };
  } catch (error) {
    if (timedOut)
      throw new RemoteFailure(
        "TIMEOUT",
        "Remote request timed out. Retry when the backend is available.",
      );
    if (controller.signal.aborted)
      throw new RemoteFailure("CANCELLED", "Remote request cancelled.");
    if (error instanceof RemoteFailure) throw error;
    throw new RemoteFailure(
      "NETWORK",
      "Backend unavailable. Local computation remains usable.",
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
export async function fetchRemoteCatalog(
  signal?: AbortSignal,
  timeoutMs?: number,
) {
  const response = await request("tasks", undefined, signal, timeoutMs);
  if (!isRemoteCatalog(response.data))
    throw new RemoteFailure("INVALID_RESPONSE", "Invalid remote task catalog.");
  return response.data;
}
export async function executeRemote(
  taskId: RemoteTaskId,
  parameters: unknown,
  signal?: AbortSignal,
  timeoutMs?: number,
): Promise<RemoteExecution> {
  const preview = previewRequest(taskId, parameters);
  const response = await request("execute", preview.body, signal, timeoutMs);
  if (!isRemoteResult(response.data, taskId))
    throw new RemoteFailure(
      "INVALID_RESPONSE",
      "Invalid response from backend.",
    );
  return {
    result: response.data,
    requestBytes: preview.bytes,
    responseBytes: response.responseBytes,
    clientDurationMs: response.clientDurationMs,
  };
}
