import { auditStore } from "../privacy-audit/auditStore";
import { executeLocal, failedResult } from "./localExecutor";
import { classifyField } from "../classification/classifier";
import { isTaskId, taskRegistry } from "./taskRegistry";
import { extractRequiredFields, validateInput } from "./validation";
import type { ComputationResult, TaskId, WorkerRequest } from "./types";
export type WorkerFactory = () => Worker;
const defaultFactory: WorkerFactory = () =>
  new Worker(new URL("./workers/computation.worker.ts", import.meta.url), {
    type: "module",
  });
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function money(value: unknown): boolean {
  return (
    record(value) &&
    value.kind === "money" &&
    Number.isSafeInteger(value.minorUnits)
  );
}
function percentage(value: unknown): boolean {
  return (
    record(value) &&
    ((value.kind === "percentage" && Number.isSafeInteger(value.basisPoints)) ||
      (value.kind === "unavailable" &&
        value.reason ===
          "Percentage unavailable because monthly income is zero."))
  );
}
export function validWorkerResult(
  value: unknown,
  taskId: TaskId,
): value is ComputationResult {
  if (!record(value) || value.taskId !== taskId || !record(value.metadata))
    return false;
  const meta = value.metadata;
  if (
    meta.location !== "LOCAL" ||
    meta.method !== "Web Worker" ||
    typeof meta.durationMs !== "number" ||
    !Number.isFinite(meta.durationMs) ||
    meta.durationMs < 0 ||
    typeof meta.timestamp !== "string" ||
    !Number.isFinite(Date.parse(meta.timestamp))
  )
    return false;
  if (value.status === "failed")
    return record(value.error) && value.error.code === "EXECUTION";
  if (
    !["completed", "unavailable"].includes(String(value.status)) ||
    !record(value.output)
  )
    return false;
  const output = value.output;
  if (value.status === "unavailable" && output.kind !== "unavailable")
    return false;
  if (value.status === "completed" && output.kind === "unavailable")
    return false;
  if (taskId === "savingsRate" || taskId === "expenseRatio")
    return percentage(output);
  if (taskId !== "financialSummary") return money(output);
  return (
    output.kind === "summary" &&
    [
      "monthlyIncome",
      "monthlyExpenses",
      "monthlySavings",
      "annualIncome",
      "annualSavings",
    ].every((key) => money(output[key])) &&
    ["savingsRate", "expenseRatio"].every((key) => percentage(output[key]))
  );
}
/** One isolated worker per request keeps cancellation/termination deterministic. */
export class LocalWorkerClient {
  private pending = new Set<() => void>();
  private disposed = false;
  constructor(
    private factory: WorkerFactory = defaultFactory,
    private timeoutMs = 5000,
  ) {}
  run(
    taskId: TaskId,
    profile: object,
    signal?: AbortSignal,
  ): Promise<ComputationResult> {
    if (!isTaskId(taskId))
      return Promise.reject(new Error("Unsupported local computation task."));
    if (this.disposed || signal?.aborted)
      return Promise.resolve(
        failedResult(taskId, {
          code: "CANCELLED",
          message: "Local computation cancelled.",
        }),
      );
    const input = extractRequiredFields(taskId, profile);
    const validated = validateInput(taskId, input);
    if (!validated.ok)
      return Promise.resolve(failedResult(taskId, validated.error));
    const auditEpoch = auditStore.epoch();
    auditStore.record("localSelected", {
      taskId,
      location: "LOCAL",
      fields: [...taskRegistry[taskId].requiredFields],
    });
    const sensitivity = taskRegistry[taskId].requiredFields.map((field) => {
      const classification = classifyField(field, input[field]);
      return {
        field,
        category: classification.category,
        level: classification.level,
      };
    });
    return new Promise((resolve) => {
      let worker: Worker | undefined;
      let ready = false;
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const requestId = crypto.randomUUID();
      const finish = (result: ComputationResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", cancel);
        this.pending.delete(cancel);
        if (worker) {
          worker.onmessage = null;
          worker.onerror = null;
          worker.onmessageerror = null;
          worker.terminate();
        }
        result.metadata.inputSensitivity = sensitivity;
        if (result.status === "completed")
          auditStore.record(
            "localCompleted",
            {
              taskId,
              location: "LOCAL",
              fields: result.metadata.inputFields,
              categories: result.metadata.inputSensitivity.map(
                (i) => i.category,
              ),
              durationMs: result.metadata.durationMs ?? undefined,
            },
            auditEpoch,
          );
        resolve(result);
      };
      const cancel = () =>
        finish(
          failedResult(
            taskId,
            { code: "CANCELLED", message: "Local computation cancelled." },
            ready ? "Web Worker" : "Main Thread",
          ),
        );
      const fallback = () => {
        const result = executeLocal(taskId, validated.input, "Main Thread");
        result.metadata.fallbackReason =
          "Web Worker unavailable or could not initialize; execution stayed in this browser.";
        finish(result);
      };
      const failure = () =>
        ready
          ? finish(
              failedResult(
                taskId,
                {
                  code: "WORKER_FAILED",
                  message: "The local worker failed. Retry the computation.",
                },
                "Web Worker",
              ),
            )
          : fallback();
      this.pending.add(cancel);
      signal?.addEventListener("abort", cancel, { once: true });
      try {
        worker = this.factory();
        worker.onmessage = (event: MessageEvent<unknown>) => {
          const data = event.data;
          if (!record(data)) {
            failure();
            return;
          }
          if (data.type === "ready" && !ready) {
            ready = true;
            clearTimeout(timer);
            timer = setTimeout(
              () =>
                finish(
                  failedResult(
                    taskId,
                    {
                      code: "TIMEOUT",
                      message: "Local computation timed out.",
                    },
                    "Web Worker",
                  ),
                ),
              this.timeoutMs,
            );
            const message: WorkerRequest = {
              type: "execute",
              requestId,
              taskId,
              input: validated.input,
            };
            try {
              worker?.postMessage(message);
            } catch {
              failure();
            }
            return;
          }
          if (
            typeof data.requestId === "string" &&
            data.requestId !== requestId
          )
            return;
          if (
            data.type !== "result" ||
            data.requestId !== requestId ||
            !validWorkerResult(data.result, taskId)
          ) {
            failure();
            return;
          }
          // Do not surface worker exception strings, even if a malformed worker supplies one.
          if (data.result.status === "failed")
            data.result.error = {
              code: "EXECUTION",
              message:
                "The calculation could not produce a safe finite result.",
            };
          finish(data.result);
        };
        worker.onerror = (event) => {
          event.preventDefault();
          failure();
        };
        worker.onmessageerror = failure;
        timer = setTimeout(fallback, this.timeoutMs);
      } catch {
        fallback();
      }
    });
  }
  cancelAll(): void {
    [...this.pending].forEach((cancel) => cancel());
  }
  dispose(): void {
    this.disposed = true;
    this.cancelAll();
  }
}
