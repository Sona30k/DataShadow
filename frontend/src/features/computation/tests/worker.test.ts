import { afterEach, expect, test, vi } from "vitest";
import { LocalWorkerClient, validWorkerResult } from "../workerClient";
import { handleWorkerMessage } from "../workerProtocol";
import { sampleData } from "../../data-input/model";
import type { WorkerRequest } from "../types";
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn((request: WorkerRequest) => {
    queueMicrotask(() => this.emit(handleWorkerMessage(request)));
  });
  emit(value: unknown) {
    this.onmessage?.({ data: value } as MessageEvent);
  }
  ready() {
    queueMicrotask(() => this.emit({ type: "ready" }));
    return this as unknown as Worker;
  }
}
afterEach(() => vi.useRealTimers());
test("worker receives only validated required fields and metadata uses actual method", async () => {
  const worker = new FakeWorker();
  const client = new LocalWorkerClient(() => worker.ready());
  const result = await client.run("annualIncome", sampleData);
  expect(worker.postMessage).toHaveBeenCalledOnce();
  expect(worker.postMessage.mock.calls[0][0].input).toEqual({
    monthlyIncome: 500000,
  });
  expect(worker.postMessage.mock.calls[0][0].requestId).toBeTruthy();
  expect(result.metadata.method).toBe("Web Worker");
  expect(result.status).toBe("completed");
  expect(worker.terminate).toHaveBeenCalledOnce();
  client.dispose();
});
test("unavailable worker and initialization error fall back locally", async () => {
  const client = new LocalWorkerClient(() => {
    throw new Error("raw-private-error");
  });
  const result = await client.run("monthlySavings", sampleData);
  expect(result.metadata.method).toBe("Main Thread");
  expect(result.status).toBe("completed");
  expect(JSON.stringify(result)).not.toContain("raw-private-error");
  client.dispose();
  const worker = new FakeWorker();
  const second = new LocalWorkerClient(() => {
    queueMicrotask(() =>
      worker.onerror?.({ preventDefault() {} } as ErrorEvent),
    );
    return worker as unknown as Worker;
  });
  expect((await second.run("annualIncome", sampleData)).metadata.method).toBe(
    "Main Thread",
  );
  second.dispose();
});
test("validation prevents worker creation", async () => {
  const factory = vi.fn();
  const client = new LocalWorkerClient(factory);
  expect((await client.run("monthlySavings", {})).error?.code).toBe(
    "VALIDATION",
  );
  expect(factory).not.toHaveBeenCalled();
  client.dispose();
});
test("startup timeout falls back; execution timeout terminates without remote fallback", async () => {
  vi.useFakeTimers();
  const worker = new FakeWorker();
  const client = new LocalWorkerClient(() => worker as unknown as Worker, 25);
  const pending = client.run("annualIncome", sampleData);
  await vi.advanceTimersByTimeAsync(26);
  expect((await pending).metadata.method).toBe("Main Thread");
  client.dispose();
  const stalled = new FakeWorker();
  stalled.postMessage.mockImplementation(() => {});
  const second = new LocalWorkerClient(() => stalled.ready(), 25);
  const running = second.run("annualIncome", sampleData);
  await vi.advanceTimersByTimeAsync(26);
  expect((await running).error?.code).toBe("TIMEOUT");
  expect(stalled.terminate).toHaveBeenCalled();
  second.dispose();
});
test("aborts and disposal cancel pending work and ignore late messages", async () => {
  const worker = new FakeWorker();
  worker.postMessage.mockImplementation(() => {});
  const client = new LocalWorkerClient(() => worker.ready());
  const controller = new AbortController();
  const pending = client.run("annualIncome", sampleData, controller.signal);
  controller.abort();
  expect((await pending).status).toBe("cancelled");
  expect(worker.onmessage).toBeNull();
  const other = client.run("annualIncome", sampleData);
  client.dispose();
  expect((await other).status).toBe("cancelled");
  expect((await client.run("annualIncome", sampleData)).status).toBe(
    "cancelled",
  );
});
test("invalid responses fail safely after initialization", async () => {
  const worker = new FakeWorker();
  worker.postMessage.mockImplementation(() => {
    queueMicrotask(() =>
      worker.emit({
        type: "result",
        requestId: worker.postMessage.mock.calls[0][0].requestId,
        result: { secret: "do-not-echo" },
      }),
    );
  });
  const client = new LocalWorkerClient(() => worker.ready());
  const result = await client.run("annualIncome", sampleData);
  expect(result.error?.code).toBe("WORKER_FAILED");
  expect(JSON.stringify(result)).not.toContain("do-not-echo");
  client.dispose();
  expect(
    validWorkerResult({ taskId: "annualIncome", metadata: {} }, "annualIncome"),
  ).toBe(false);
});
test("wrong request IDs are ignored until a matching response arrives", async () => {
  const worker = new FakeWorker();
  worker.postMessage.mockImplementation((request) => {
    queueMicrotask(() => {
      worker.emit({ ...handleWorkerMessage(request), requestId: "stale" });
      worker.emit(handleWorkerMessage(request));
    });
  });
  const client = new LocalWorkerClient(() => worker.ready());
  expect((await client.run("annualIncome", sampleData)).status).toBe(
    "completed",
  );
  client.dispose();
});
