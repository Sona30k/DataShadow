import { afterEach, expect, test, vi } from "vitest";
import { cacheEligible, cacheNameForVersion } from "../cachePolicy";
import { deferredTasks } from "../deferredTaskManager";
import { minimize } from "../../data-minimization/minimizationEngine";
import { approvalBinding } from "../../transmission-guard/transmissionGuard";
import { evaluateExecution } from "../../decision-engine/decisionEngine";
import { ExecutionOrchestrator } from "../../decision-engine/executionOrchestrator";
import type {
  ExecutionSnapshot,
  OrchestratedExecution,
} from "../../decision-engine/types";
import { activityStore } from "../../network-activity/activityStore";
import { sessionEvents } from "../../connectivity/events";
import { response, result } from "../../computation/tests/remoteFixtures";
afterEach(() => {
  deferredTasks.clear();
  sessionEvents.clear();
  activityStore.clear();
  vi.restoreAllMocks();
});
function fixture() {
  const plan = minimize(
    "income_band_benchmark",
    () => "5000",
    {},
    "old-revision",
  );
  const snapshot: ExecutionSnapshot = {
    taskId: plan.taskId,
    localInputs: {},
    parameters: plan.parameters,
    plan,
    approval: approvalBinding(plan.body, plan.revision),
    capabilities: { webWorker: false, mainThread: true },
    connectivity: {
      browserOnline: false,
      backend: "unavailable",
      state: "OFFLINE",
    },
  };
  const execution: OrchestratedExecution = {
    decision: evaluateExecution(snapshot),
    status: "unavailable",
  };
  return { snapshot, execution };
}
test("cache allowlist permits only same-origin public GET assets, never API data, query strings or POST", () => {
  const origin = "https://example.test",
    assets = ["/index.html", "/assets/app.js", "/assets/computation.worker.js"];
  expect(cacheEligible(origin + "/index.html", "GET", origin, assets)).toBe(
    true,
  );
  expect(
    cacheEligible(
      origin + "/assets/computation.worker.js",
      "GET",
      origin,
      assets,
    ),
  ).toBe(true);
  for (const [url, method] of [
    [origin + "/api/health", "GET"],
    [origin + "/api/computations/remote/execute", "POST"],
    [origin + "/index.html?profile=private", "GET"],
    [origin + "/assets/app.js", "POST"],
    ["https://other.test/assets/app.js", "GET"],
    [origin + "/private.json", "GET"],
  ])
    expect(cacheEligible(url, method, origin, assets)).toBe(false);
});
test("deferral stores only safe metadata, deduplicates, blocks unauthorized requests and never invokes fetch", () => {
  const fetch = vi.spyOn(globalThis, "fetch"),
    { snapshot, execution } = fixture();
  const id = deferredTasks.defer(snapshot, execution);
  expect(deferredTasks.defer(snapshot, execution)).toBe(id);
  expect(deferredTasks.getSnapshot()).toHaveLength(1);
  const text = JSON.stringify(deferredTasks.getSnapshot());
  for (const value of [
    "5000",
    "4000_6000",
    "old-revision",
    '"approval":',
    '"parameters":',
    '"body":',
  ])
    expect(text).not.toContain(value);
  expect(() =>
    deferredTasks.defer({ ...snapshot, approval: null }, execution),
  ).toThrow();
  expect(fetch).not.toHaveBeenCalled();
  expect(activityStore.getSnapshot().initiated).toBe(0);
  expect(sessionEvents.getSnapshot()[0].kind).toBe("Remote task deferred");
});
test("recovery only marks review; cancellation and clear prevent execution; begin synchronously prevents duplicates", () => {
  const fetch = vi.spyOn(globalThis, "fetch"),
    { snapshot, execution } = fixture();
  const id = deferredTasks.defer(snapshot, execution);
  deferredTasks.recovered();
  deferredTasks.recovered();
  expect(deferredTasks.getSnapshot()[0].status).toBe("READY_FOR_REVIEW");
  expect(fetch).not.toHaveBeenCalled();
  expect(deferredTasks.review(id)).toBe(true);
  expect(deferredTasks.begin(id)).toBe(true);
  expect(deferredTasks.begin(id)).toBe(false);
  deferredTasks.cancel(id);
  expect(deferredTasks.getSnapshot()[0].status).toBe("CANCELLED");
  expect(deferredTasks.begin(id)).toBe(false);
  deferredTasks.finish(id, { ...execution, status: "completed" });
  expect(deferredTasks.getSnapshot()[0].status).toBe("CANCELLED");
  deferredTasks.clear();
  expect(deferredTasks.getSnapshot()).toEqual([]);
});
test("offline local task executes with zero traffic; permitted remote is unavailable without probing", async () => {
  const fetch = vi.spyOn(globalThis, "fetch");
  const { snapshot } = fixture(),
    orchestrator = new ExecutionOrchestrator();
  const remote = await orchestrator.execute(
    () => snapshot,
    new AbortController().signal,
  );
  expect(remote.status).toBe("unavailable");
  const local = await orchestrator.execute(
    () => ({
      ...snapshot,
      taskId: "monthlySavings",
      localInputs: { monthlyIncome: "5000", monthlyExpenses: "2800" },
      plan: undefined,
      approval: null,
      parameters: {},
    }),
    new AbortController().signal,
  );
  expect(local.local?.output).toMatchObject({ minorUnits: 220000 });
  expect(fetch).not.toHaveBeenCalled();
  orchestrator.dispose();
});
test("reconstructed current source requires fresh approval; guarded execution emits one exact POST", async () => {
  const { snapshot, execution } = fixture(),
    id = deferredTasks.defer(snapshot, execution);
  deferredTasks.recovered();
  deferredTasks.review(id);
  const plan = minimize(
    "income_band_benchmark",
    () => "8100",
    {},
    "new-revision",
  );
  let current = {
    ...snapshot,
    plan,
    parameters: plan.parameters,
    connectivity: {
      browserOnline: true,
      backend: "available" as const,
      state: "ONLINE" as const,
    },
  };
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url) =>
      String(url).endsWith("/health")
        ? response({ status: "ok" })
        : response(result("income_band_benchmark")),
    );
  const orchestrator = new ExecutionOrchestrator();
  expect(
    (await orchestrator.execute(() => current, new AbortController().signal))
      .status,
  ).toBe("blocked");
  expect(fetch).not.toHaveBeenCalled();
  current = { ...current, approval: approvalBinding(plan.body, plan.revision) };
  expect(deferredTasks.begin(id)).toBe(true);
  const completed = await orchestrator.execute(
    () => current,
    new AbortController().signal,
  );
  deferredTasks.finish(id, completed);
  expect(deferredTasks.getSnapshot()[0].status).toBe("COMPLETED");
  expect(deferredTasks.begin(id)).toBe(false);
  expect(
    fetch.mock.calls.filter(([, init]) => init?.method === "POST"),
  ).toHaveLength(1);
  expect(fetch.mock.calls.at(-1)?.[1]?.body).toBe(plan.body);
  orchestrator.dispose();
});

test("cache versions isolate changed public build contents", () => {
  expect(cacheNameForVersion("build-a")).toBe("datashadow-public-v7-build-a");
  expect(cacheNameForVersion("build-a")).not.toBe(
    cacheNameForVersion("build-b"),
  );
});
