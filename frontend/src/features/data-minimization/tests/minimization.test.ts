import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  ageGroup,
  incomeBand,
  occupationGroup,
  transform,
  transformationRegistry,
} from "../transformationRegistry";
import { minimize, payloadMetrics, byteSize } from "../minimizationEngine";
import {
  approvalBinding,
  validateTransmission,
  type GuardRequest,
} from "../../transmission-guard/transmissionGuard";
import { controlledRequest } from "../../../services/controlledApi";
import { activityStore } from "../../network-activity/activityStore";
import {
  guardScenarios,
  playgroundRequest,
} from "../../transmission-guard/TransmissionGuardPlayground";
import { result, response } from "../../computation/tests/remoteFixtures";
import { executeRemote } from "../../computation/remoteExecutor";
import { ExecutionOrchestrator } from "../../decision-engine/executionOrchestrator";
import type { ExecutionSnapshot } from "../../decision-engine/types";
beforeEach(() => activityStore.clear());
afterEach(() => vi.restoreAllMocks());
test.each([
  [0, "under_18"],
  [17, "under_18"],
  [18, "18_25"],
  [25, "18_25"],
  [26, "26_40"],
  [40, "26_40"],
  [41, "41_60"],
  [60, "41_60"],
  [61, "61_plus"],
  [120, "61_plus"],
])("age boundary %s → %s", (value, expected) =>
  expect(ageGroup(value)).toBe(expected),
);
test.each(["", -1, 18.5, 121, Infinity, NaN, null, {}, "2e1", " "])(
  "reject invalid age %s",
  (value) => expect(() => ageGroup(value)).toThrow(),
);
test.each([
  ["0", "below_2000"],
  ["1999.999", "below_2000"],
  ["2000", "2000_4000"],
  ["3999.999", "2000_4000"],
  ["4000", "4000_6000"],
  ["5999.99", "4000_6000"],
  ["6000", "6000_10000"],
  ["9999.99", "6000_10000"],
  ["10000", "10000_plus"],
])("income boundary %s → %s", (value, expected) =>
  expect(incomeBand(value)).toBe(expected),
);
test.each([
  "",
  -1,
  Infinity,
  NaN,
  null,
  {},
  "2e3",
  "1000000000000000000000000",
])("reject invalid income %s", (value) =>
  expect(() => incomeBand(value)).toThrow(),
);
test("occupation aliases normalize deterministically and ambiguous descriptions require explicit selection", () => {
  expect(occupationGroup("  SELF-employed ")).toBe("self_employed");
  expect(occupationGroup("Software   Engineer")).toBe("salaried");
  expect(occupationGroup("student")).toBe("student");
  expect(() => occupationGroup("Product designer")).toThrow("explicitly");
  expect(() => occupationGroup("constructor")).toThrow();
});
test("financial ratios reuse local arithmetic, remain sensitive and have no remote task permissions", () => {
  for (const [id, value] of [
    ["savings_rate", 44],
    ["expense_ratio", 56],
  ] as const) {
    const r = transform(id, (f) => (f === "monthlyIncome" ? "5000" : "2800"));
    expect(r.value).toBe(value);
    expect(r.lineage.derivedCategory).toBe("SENSITIVE");
    expect(transformationRegistry[id].tasks).toEqual([]);
  }
  expect(() => transform("savings_rate", () => 0)).toThrow();
  expect(() => transform("unknown", () => 1)).toThrow();
});
test("only required source is accessed, original object unchanged, lineage has no values", () => {
  const profile = {
    monthlyIncome: "5000",
    age: "29",
    email: "synthetic@example.com",
    token: "synthetic-secret",
  };
  const copy = { ...profile };
  const read = vi.fn((f) => profile[f as keyof typeof profile]);
  const plan = minimize("income_band_benchmark", read);
  expect(read.mock.calls).toEqual([["monthlyIncome"]]);
  expect(profile).toEqual(copy);
  expect(plan.parameters).toEqual({ income_band: "4000_6000" });
  expect(plan.lineage[0]).toMatchObject({
    sourceFields: ["monthlyIncome"],
    sourceCategories: ["SENSITIVE"],
    derivedCategory: "SENSITIVE",
    transformationId: "income_band",
    version: "6.0.0",
  });
  expect(JSON.stringify(plan)).not.toContain("5000");
  expect(JSON.stringify(plan)).not.toContain("synthetic-secret");
  const none = minimize("savings_benchmark", () => {
    throw Error("must not access");
  });
  expect(none.parameters).toEqual({});
  expect(none.sourceFields).toEqual([]);
  expect(() =>
    minimize("income_band_benchmark", read, { email: "secret" }),
  ).toThrow();
  expect(() => minimize("unknown" as never, read)).toThrow();
  const occupation = minimize(
    "occupation_benchmark",
    () => "student",
    {},
    "revision",
    true,
  );
  expect(occupation.lineage[0].sourceFields).toEqual(["occupation"]);
});
test("UTF-8 comparison uses comparable envelopes, counts populated required and excluded fields; empty profile remains finite", () => {
  const profile = {
    monthlyIncome: "5000",
    fullName: "例",
    email: "",
    age: "29",
  };
  const plan = minimize(
    "income_band_benchmark",
    (f) => profile[f as keyof typeof profile],
  );
  const metrics = payloadMetrics(plan.taskId, profile, plan);
  expect(metrics).toMatchObject({
    populated: 3,
    required: 1,
    excluded: 2,
    derived: 1,
    minimizedBytes: byteSize(plan.body),
  });
  expect(metrics.baselineBytes).toBe(
    byteSize(JSON.stringify({ task_id: plan.taskId, parameters: profile })),
  );
  expect(metrics.reduction).toBeCloseTo(
    ((metrics.baselineBytes - metrics.minimizedBytes) / metrics.baselineBytes) *
      100,
  );
  expect(byteSize("例")).toBe(3);
  const empty = minimize("savings_benchmark", () => undefined);
  expect(payloadMetrics(empty.taskId, {}, empty)).toMatchObject({
    populated: 0,
    required: 0,
    excluded: 0,
    reduction: 0,
  });
});
test.each(guardScenarios.map((s, i) => [s, i] as const))(
  "playground shares pure policy: %s",
  (_s, i) => {
    const fetch = vi.spyOn(globalThis, "fetch");
    const initial = activityStore.getSnapshot();
    expect(validateTransmission(playgroundRequest(i)).ok).toBe(i < 2);
    expect(fetch).not.toHaveBeenCalled();
    expect(activityStore.getSnapshot()).toBe(initial);
  },
);
test("strict guard ordering rejects endpoint, method, envelope, nested fields, categories, task and provenance", () => {
  const good = playgroundRequest(0);
  const parsed = JSON.parse(good.body!);
  const bad: GuardRequest[] = [
    { ...good, endpoint: "https://example.com" },
    { ...good, endpoint: "/api/health?token=x" },
    { ...good, method: "GET" },
    { ...good, body: JSON.stringify({ ...parsed, email: "private" }) },
    {
      ...good,
      body: JSON.stringify({
        ...parsed,
        parameters: { income_band: { value: "4000_6000" } },
      }),
    },
    {
      ...good,
      body: JSON.stringify({ ...parsed, parameters: { income_band: 4000 } }),
    },
    { ...good, body: JSON.stringify({ ...parsed, task_id: "unknown" }) },
    { ...good, plan: undefined },
    { ...good, plan: { ...good.plan!, version: "old" } },
    {
      ...good,
      plan: {
        ...good.plan!,
        lineage: [
          { ...good.plan!.lineage[0], derivedCategory: "NON_SENSITIVE" },
        ],
      },
    },
  ];
  for (const request of bad)
    expect(validateTransmission(request).ok).toBe(false);
  expect(
    validateTransmission({ endpoint: "/api/health", method: "GET" }).ok,
  ).toBe(true);
  expect(
    validateTransmission({ endpoint: "/api/health", method: "GET", body: "{}" })
      .ok,
  ).toBe(false);
});
test("approval binds exact body, destination, policy and source revision even within same band", () => {
  const good = playgroundRequest(0);
  expect(validateTransmission(good).ok).toBe(true);
  for (const approval of [
    approvalBinding(good.body!, "different"),
    approvalBinding(good.body!, good.plan!.revision, "/other"),
    approvalBinding(good.body!, good.plan!.revision, good.endpoint, "old"),
  ])
    expect(validateTransmission({ ...good, approval }).ok).toBe(false);
  const changed = minimize(
    "income_band_benchmark",
    () => "5100",
    {},
    "new-source-revision",
  );
  expect(changed.body).toBe(good.body);
  expect(validateTransmission({ ...good, plan: changed }).ok).toBe(false);
});
test("blocked production requests never fetch; safe activity keeps blocked attempts separate", async () => {
  const fetch = vi.spyOn(globalThis, "fetch");
  for (let i = 2; i < 9; i++)
    await expect(controlledRequest(playgroundRequest(i))).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
  const state = activityStore.getSnapshot();
  expect(state).toMatchObject({
    blocked: 7,
    initiated: 0,
    computationBytes: 0,
  });
  expect(JSON.stringify(state)).not.toContain("SYNTHETIC-ACCOUNT");
  expect(JSON.stringify(state)).not.toContain("4000_6000");
});
test("exact preview body transmitted through remote executor and counted once; missing approval denied", async () => {
  const good = playgroundRequest(0);
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(response(result("income_band_benchmark")));
  await executeRemote(
    "income_band_benchmark",
    good.plan!.parameters,
    undefined,
    undefined,
    good.approval,
    good.plan,
  );
  expect(fetch.mock.calls[0][1]?.body).toBe(good.body);
  expect(activityStore.getSnapshot()).toMatchObject({
    initiated: 1,
    completed: 1,
    blocked: 0,
    computationBytes: byteSize(good.body!),
  });
  await expect(
    executeRemote("income_band_benchmark", good.plan!.parameters),
  ).rejects.toMatchObject({ code: "BLOCKED" });
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("failed, cancelled and cleared pending requests have accurate distinct counters", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("sensitive-failure"));
  await expect(
    controlledRequest({ endpoint: "/api/health", method: "GET" }),
  ).rejects.toThrow();
  expect(activityStore.getSnapshot()).toMatchObject({
    initiated: 1,
    failed: 1,
    completed: 0,
  });
  expect(JSON.stringify(activityStore.getSnapshot())).not.toContain(
    "sensitive-failure",
  );
  fetch.mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener("abort", () => reject(Error("abort"))),
      ),
  );
  const controller = new AbortController();
  const pending = controlledRequest(
    { endpoint: "/api/health", method: "GET" },
    controller.signal,
  );
  controller.abort();
  await expect(pending).rejects.toThrow();
  expect(activityStore.getSnapshot().entries[0].status).toBe("cancelled");
  expect(activityStore.getSnapshot().failed).toBe(1);
  const c = new AbortController();
  const pending2 = controlledRequest(
    { endpoint: "/api/health", method: "GET" },
    c.signal,
  );
  activityStore.clear();
  c.abort();
  await expect(pending2).rejects.toThrow();
  expect(activityStore.getSnapshot()).toMatchObject({
    initiated: 0,
    failed: 0,
    completed: 0,
    entries: [],
  });
});
test("automatic transformed execution rechecks source revision after health and never sends stale approval", async () => {
  const good = playgroundRequest(0);
  let snapshot: ExecutionSnapshot = {
    taskId: "income_band_benchmark",
    localInputs: {},
    parameters: good.plan!.parameters,
    plan: good.plan,
    approval: good.approval!,
    capabilities: { webWorker: false, mainThread: true },
    connectivity: { browserOnline: true, backend: "available" },
  };
  const remote = vi.fn();
  const orchestrator = new ExecutionOrchestrator(
    undefined,
    remote,
    async () => {
      const plan = minimize(
        "income_band_benchmark",
        () => "5100",
        {},
        "changed",
      );
      snapshot = { ...snapshot, plan, parameters: plan.parameters };
    },
  );
  const r = await orchestrator.execute(
    () => snapshot,
    new AbortController().signal,
  );
  expect(r.decision.outcome).toBe("BLOCKED");
  expect(remote).not.toHaveBeenCalled();
  expect(activityStore.getSnapshot().blocked).toBe(1);
  orchestrator.dispose();
});
