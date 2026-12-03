import { isTaskId } from "./taskRegistry";
import { isValidatedInput } from "./validation";
import { executeLocal } from "./localExecutor";
import type { WorkerResponse } from "./types";
export function handleWorkerMessage(message: unknown): WorkerResponse {
  const data =
    message && typeof message === "object"
      ? (message as Record<string, unknown>)
      : {};
  const requestId =
    typeof data.requestId === "string" && data.requestId.length <= 100
      ? data.requestId
      : "";
  if (data.type !== "execute" || !requestId)
    return {
      type: "error",
      requestId,
      error: {
        code: "INVALID_MESSAGE",
        message: "Invalid local worker request.",
      },
    };
  if (!isTaskId(data.taskId))
    return {
      type: "error",
      requestId,
      error: {
        code: "UNKNOWN_TASK",
        message: "Unsupported local computation task.",
      },
    };
  if (
    !isValidatedInput(data.taskId, data.input) ||
    Object.keys(data).some(
      (key) => !["type", "requestId", "taskId", "input"].includes(key),
    )
  )
    return {
      type: "error",
      requestId,
      error: {
        code: "INVALID_MESSAGE",
        message: "Invalid local worker input.",
      },
    };
  return {
    type: "result",
    requestId,
    result: executeLocal(data.taskId, data.input, "Web Worker"),
  };
}
