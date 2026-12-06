import {
  controlledRequest,
  ApiFailure,
  recordBlocked,
} from "../../services/controlledApi";
import type { TransmissionPlan } from "../data-minimization/minimizationEngine";
import {
  isRemoteCatalog,
  isRemoteResult,
  previewRequest,
} from "./remoteValidation";
import type { RemoteExecution, RemoteTaskId } from "./remoteTypes";
export class RemoteFailure extends Error {
  constructor(
    public code:
      | "BLOCKED"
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
  approval?: string | null,
  plan?: TransmissionPlan,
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
  try {
    return await controlledRequest(
      {
        endpoint: `/api/computations/remote/${path}`,
        method: body === undefined ? "GET" : "POST",
        body,
        approval,
        plan,
      },
      controller.signal,
    );
  } catch (error) {
    if (timedOut)
      throw new RemoteFailure(
        "TIMEOUT",
        "Remote request timed out. Retry when the backend is available.",
      );
    if (controller.signal.aborted)
      throw new RemoteFailure("CANCELLED", "Remote request cancelled.");
    if (error instanceof ApiFailure)
      throw new RemoteFailure(error.code, error.message);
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
  approval?: string | null,
  plan?: TransmissionPlan,
): Promise<RemoteExecution> {
  let preview: ReturnType<typeof previewRequest>;
  try {
    preview = previewRequest(taskId, parameters);
  } catch {
    recordBlocked({
      endpoint: "/api/computations/remote/execute",
      method: "POST",
      body: "{}",
    });
    throw new RemoteFailure(
      "BLOCKED",
      "Request does not satisfy the registered contract.",
    );
  }
  const response = await request(
    "execute",
    preview.body,
    signal,
    timeoutMs,
    approval,
    plan,
  );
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
