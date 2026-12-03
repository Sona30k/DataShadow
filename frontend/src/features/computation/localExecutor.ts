import { classifyField } from "../classification/classifier";
import { taskRegistry } from "./taskRegistry";
import type {
  ComputationError,
  ComputationResult,
  ExecutionMetadata,
  ExecutionMethod,
  TaskId,
  ValidatedInput,
} from "./types";
export function metadata(
  taskId: TaskId,
  method: ExecutionMethod,
  durationMs: number | null = null,
): ExecutionMetadata {
  const fields = [...taskRegistry[taskId].requiredFields];
  return {
    location: "LOCAL",
    method,
    durationMs,
    timestamp: new Date().toISOString(),
    inputFields: fields,
    inputSensitivity: fields.map((field) => {
      const classification = classifyField(field, "0");
      return {
        field,
        category: classification.category,
        level: classification.level,
      };
    }),
    derivedSensitivity: "SENSITIVE",
  };
}
export function failedResult(
  taskId: TaskId,
  error: ComputationError,
  method: ExecutionMethod = "Main Thread",
): ComputationResult {
  return {
    taskId,
    status: error.code === "CANCELLED" ? "cancelled" : "failed",
    error,
    metadata: metadata(taskId, method),
  };
}
export function executeLocal(
  taskId: TaskId,
  input: ValidatedInput,
  method: ExecutionMethod,
): ComputationResult {
  const start = performance.now();
  try {
    const output = taskRegistry[taskId].compute(input);
    // Registry ties each task ID to its output contract; dynamic dispatch preserves that pair.
    return {
      taskId,
      output,
      status: output.kind === "unavailable" ? "unavailable" : "completed",
      metadata: metadata(taskId, method, performance.now() - start),
    } as ComputationResult;
  } catch {
    const result = failedResult(
      taskId,
      {
        code: "EXECUTION",
        message: "The calculation could not produce a safe finite result.",
      },
      method,
    );
    result.metadata.durationMs = performance.now() - start;
    return result;
  }
}
