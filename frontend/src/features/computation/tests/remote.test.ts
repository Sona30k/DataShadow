import { minimize } from "../../data-minimization/minimizationEngine";
import { approvalBinding } from "../../transmission-guard/transmissionGuard";
import { approvalKey } from "../../decision-engine/approval";
import { afterEach, expect, test, vi } from "vitest";
import {
  buildRemotePayload,
  isRemoteCatalog,
  isRemoteResult,
  previewRequest,
} from "../remoteValidation";
import { executeRemote, fetchRemoteCatalog } from "../remoteExecutor";
import { remoteTaskIds } from "../remoteTaskRegistry";
import { catalog, response, result } from "./remoteFixtures";
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
test("constructs exact allowlisted requests and measures UTF-8 body", () => {
  const preview = previewRequest("occupation_benchmark", {
    occupation_category: "student",
  });
  expect(preview.body).toBe(
    '{"task_id":"occupation_benchmark","parameters":{"occupation_category":"student"}}',
  );
  expect(preview.bytes).toBe(new TextEncoder().encode(preview.body).byteLength);
  expect(buildRemotePayload("savings_benchmark")).toEqual({
    task_id: "savings_benchmark",
    parameters: {},
  });
});
test("rejects raw profile data, nested data, local results, unknown tasks and categories", () => {
  for (const params of [
    { monthlyIncome: "5000" },
    { email: "synthetic@example.com" },
    { classification: [] },
    { output: { minorUnits: 220000 } },
    { arbitrary: { token: "secret" } },
  ])
    expect(() => buildRemotePayload("savings_benchmark", params)).toThrow();
  for (const params of [
    {},
    { occupation_category: "doctor" },
    { occupation_category: "student", name: "secret" },
    { occupation_category: ["student"] },
  ])
    expect(() => buildRemotePayload("occupation_benchmark", params)).toThrow();
  expect(() =>
    buildRemotePayload("regional_benchmark", { region_category: "real city" }),
  ).toThrow();
  // Runtime protection even for untyped callers.
  expect(() => buildRemotePayload("unknown" as never)).toThrow();
});
test("retrieves and validates complete catalog", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(response(catalog));
  expect(await fetchRemoteCatalog()).toEqual(catalog);
  expect(fetch.mock.calls[0][1]?.method).toBe("GET");
  expect(fetch.mock.calls[0][1]?.body).toBeUndefined();
  expect(isRemoteCatalog([...catalog.slice(1), catalog[1]])).toBe(false);
  fetch.mockResolvedValueOnce(response([]));
  await expect(fetchRemoteCatalog()).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
  });
});
test.each(remoteTaskIds)(
  "executes %s with exact preview, result schema and measured metadata",
  async (taskId) => {
    const plan =
      taskId === "income_band_benchmark" || taskId === "age_group_benchmark"
        ? minimize(taskId, () =>
            taskId === "income_band_benchmark" ? "5000" : "22",
          )
        : undefined;
    const parameters =
      plan?.parameters ??
      (taskId === "occupation_benchmark"
        ? { occupation_category: "student" }
        : taskId === "regional_benchmark"
          ? { region_category: "demo_north" }
          : {});
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(response(result(taskId)));
    const execution = await executeRemote(
      taskId,
      parameters,
      undefined,
      undefined,
      plan
        ? approvalBinding(plan.body, plan.revision)
        : approvalKey(taskId, parameters),
      plan,
    );
    const preview = previewRequest(taskId, parameters);
    expect(fetch.mock.calls[0][1]?.body).toBe(preview.body);
    expect(fetch.mock.calls[0][0]).not.toContain("?");
    expect(fetch.mock.calls[0][1]?.credentials).toBe("omit");
    expect(execution.requestBytes).toBe(preview.bytes);
    expect(execution.responseBytes).toBe(
      new TextEncoder().encode(JSON.stringify(result(taskId))).byteLength,
    );
    expect(execution.clientDurationMs).toBeGreaterThanOrEqual(0);
    expect(execution.result).toEqual(result(taskId));
  },
);
test("rejects mismatched outputs, invalid timing, unexpected keys, wrong units and missing fields", () => {
  const valid = result();
  for (const value of [
    { ...valid, task_id: "expense_benchmark" },
    { ...valid, server_duration_ms: -1 },
    { ...valid, sample_size: 1 },
    { ...valid, extra: "raw" },
    { ...valid, dataset: { ...valid.dataset, synthetic: false } },
    {
      ...valid,
      output: { kind: "rate", metric: "expense_ratio", statistics: {} },
    },
    { ...valid, timestamp: "invalid" },
  ])
    expect(isRemoteResult(value, "savings_benchmark")).toBe(false);
  expect(
    isRemoteResult(
      {
        ...valid,
        status: "unavailable",
        sample_size: 0,
        output: null,
        error: { code: "INSUFFICIENT_DATA", message: "Not enough records" },
      },
      "savings_benchmark",
    ),
  ).toBe(true);
});
test("sanitizes network, HTTP, malformed JSON and invalid response errors", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("raw private information"));
  await expect(executeRemote("savings_benchmark", {})).rejects.toMatchObject({
    code: "NETWORK",
    message: "Backend unavailable. Local computation remains usable.",
  });
  fetch.mockResolvedValueOnce(
    new Response("private backend stack", { status: 500 }),
  );
  await expect(executeRemote("savings_benchmark", {})).rejects.toMatchObject({
    code: "HTTP",
    message: "Backend request failed (HTTP 500).",
  });
  fetch.mockResolvedValueOnce(new Response("not JSON"));
  await expect(executeRemote("savings_benchmark", {})).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
  });
  fetch.mockResolvedValueOnce(response({ secret: "private" }));
  await expect(executeRemote("savings_benchmark", {})).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
  });
});
function abortableFetch() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        const fail = () => reject(new DOMException("Aborted", "AbortError"));
        if (init?.signal?.aborted) fail();
        else init?.signal?.addEventListener("abort", fail, { once: true });
      }),
  );
}
test("timeout aborts request and reports timeout", async () => {
  vi.useFakeTimers();
  abortableFetch();
  const pending = expect(
    executeRemote("savings_benchmark", {}, undefined, 50),
  ).rejects.toMatchObject({ code: "TIMEOUT" });
  await vi.advanceTimersByTimeAsync(51);
  await pending;
});
test("supports cancellation and pre-aborted signals", async () => {
  abortableFetch();
  const controller = new AbortController();
  const pending = expect(
    executeRemote("savings_benchmark", {}, controller.signal),
  ).rejects.toMatchObject({ code: "CANCELLED" });
  controller.abort();
  await pending;
  await expect(fetchRemoteCatalog(controller.signal)).rejects.toMatchObject({
    code: "CANCELLED",
  });
});
