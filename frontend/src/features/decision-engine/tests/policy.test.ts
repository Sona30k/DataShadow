import { expect, test, vi } from "vitest";
import { capabilityFor, unifiedTaskIds } from "../capabilityRegistry";
import { applyDecisionPolicy } from "../decisionPolicy";
import { evaluateExecution } from "../decisionEngine";
import { approvalKey } from "../approval";
import { ExecutionOrchestrator } from "../executionOrchestrator";
import type { DecisionContext, ExecutionSnapshot } from "../types";
import { LocalWorkerClient } from "../../computation/workerClient";
import { executeLocal } from "../../computation/localExecutor";
import { result } from "../../computation/tests/remoteFixtures";
import type { RemoteExecution } from "../../computation/remoteTypes";
const context = (): DecisionContext => ({
  inputs: [
    { field: "monthlyIncome", valid: true, category: "SENSITIVE" },
    { field: "monthlyExpenses", valid: true, category: "SENSITIVE" },
  ],
  capabilities: { webWorker: true, mainThread: true },
  connectivity: { browserOnline: true, backend: "available" },
  remoteContract: "valid",
  categoryApproved: true,
});
const snapshot = (taskId = "monthlySavings"): ExecutionSnapshot => ({
  taskId,
  localInputs: { monthlyIncome: "5000", monthlyExpenses: "2800" },
  parameters: {},
  approval: null,
  capabilities: { webWorker: false, mainThread: true },
  connectivity: { browserOnline: true, backend: "available" },
});
test("adapts all twelve tasks from existing registries without invented local benchmarks", () => {
  expect(unifiedTaskIds).toHaveLength(12);
  expect(capabilityFor("savings_benchmark")).toMatchObject({
    localImplementation: false,
    remoteImplementation: true,
  });
  expect(capabilityFor("monthlySavings")).toMatchObject({
    localImplementation: true,
    remoteImplementation: false,
  });
});
test.each(["SENSITIVE", "CRITICAL", "UNKNOWN"] as const)(
  "%s inputs remain eligible for valid local processing without backend",
  (category) => {
    const ctx = context();
    ctx.inputs = ctx.inputs.map((input) => ({ ...input, category }));
    ctx.connectivity.backend = "unavailable";
    expect(
      applyDecisionPolicy(capabilityFor("monthlySavings"), ctx),
    ).toMatchObject({ outcome: "LOCAL", method: "Web Worker" });
  },
);
test("prefers local even when both locations exist and remote parameters are unsafe", () => {
  const task = {
    ...capabilityFor("monthlySavings")!,
    remoteImplementation: true,
    supportedLocations: ["LOCAL", "REMOTE"] as const,
  };
  const ctx = context();
  ctx.remoteContract = "unauthorized";
  expect(applyDecisionPolicy(task, ctx).outcome).toBe("LOCAL");
});
test("chooses main-thread fallback or unavailable, never a remote downgrade", () => {
  const ctx = context();
  ctx.capabilities.webWorker = false;
  expect(applyDecisionPolicy(capabilityFor("monthlySavings"), ctx).method).toBe(
    "Main Thread",
  );
  ctx.capabilities.mainThread = false;
  expect(
    applyDecisionPolicy(capabilityFor("monthlySavings"), ctx).outcome,
  ).toBe("UNAVAILABLE");
});
test("server resource requires remote; browser online indicator is advisory", () => {
  const ctx = context();
  ctx.connectivity.browserOnline = false;
  expect(
    applyDecisionPolicy(capabilityFor("savings_benchmark"), ctx),
  ).toMatchObject({
    outcome: "REMOTE",
    reasons: ["SERVER_RESOURCE_REQUIRED", "REMOTE_ALLOWED"],
  });
  ctx.connectivity.backend = "unavailable";
  expect(
    applyDecisionPolicy(capabilityFor("savings_benchmark"), ctx).reasons,
  ).toContain("BACKEND_UNAVAILABLE");
});
test("unknown tasks and missing inputs do not proceed", () => {
  expect(evaluateExecution(snapshot("not-a-task-private-value"))).toMatchObject(
    {
      outcome: "BLOCKED",
      taskId: "unsupported",
      reasons: ["UNREGISTERED_TASK"],
    },
  );
  expect(
    JSON.stringify(evaluateExecution(snapshot("not-a-task-private-value"))),
  ).not.toContain("private-value");
  const input = snapshot();
  input.localInputs = {};
  expect(evaluateExecution(input).outcome).toBe("UNAVAILABLE");
});
test.each(["unauthorized", "unknown"] as const)(
  "rejects %s remote contracts before backend checks",
  (remoteContract) => {
    const ctx = context();
    ctx.remoteContract = remoteContract;
    ctx.connectivity.backend = "unavailable";
    const decision = applyDecisionPolicy(
      capabilityFor("savings_benchmark"),
      ctx,
    );
    expect(decision.outcome).toBe("BLOCKED");
    expect(decision.trace.some((step) => step.rule.startsWith("H"))).toBe(
      false,
    );
  },
);
test("unknown classified remote input is not safe even with a valid contract", () => {
  const ctx = context();
  ctx.inputs = [
    { field: "occupation_category", valid: true, category: "UNKNOWN" },
  ];
  expect(
    applyDecisionPolicy(capabilityFor("occupation_benchmark"), ctx).reasons,
  ).toContain("UNKNOWN_REMOTE_DATA");
});
test("category approval binds task and exact payload and rejects extra fields", () => {
  const input = snapshot("occupation_benchmark");
  input.parameters = { occupation_category: "student" };
  expect(evaluateExecution(input).reasons).toContain("APPROVAL_REQUIRED");
  input.approval = approvalKey("occupation_benchmark", input.parameters);
  expect(evaluateExecution(input).outcome).toBe("REMOTE");
  input.parameters = { occupation_category: "salaried" };
  expect(evaluateExecution(input).outcome).toBe("BLOCKED");
  input.parameters = {
    occupation_category: "student",
    email: "synthetic-secret",
  };
  const decision = evaluateExecution(input);
  expect(decision.outcome).toBe("BLOCKED");
  expect(JSON.stringify(decision)).not.toContain("synthetic-secret");
  input.taskId = "regional_benchmark";
  input.parameters = { region_category: "demo_north" };
  expect(evaluateExecution(input).outcome).toBe("BLOCKED");
});
test("policy is deterministic; decisions measure duration and omit raw values", () => {
  const task = capabilityFor("monthlySavings");
  expect(applyDecisionPolicy(task, context())).toEqual(
    applyDecisionPolicy(task, context()),
  );
  const decision = evaluateExecution(snapshot());
  expect(decision.durationMs).toBeGreaterThanOrEqual(0);
  expect(decision.inputs).toEqual(context().inputs);
  expect(decision.trace.at(-1)?.description).toBe("LOCAL");
  expect(
    decision.trace.find((step) => step.rule.includes("Remote policy"))?.status,
  ).toBe("not-applicable");
  expect(decision).not.toHaveProperty("localInputs");
  expect(decision).not.toHaveProperty("parameters");
});
test("orchestrator uses real local executor and never remote fallback after local failure", async () => {
  const local = new LocalWorkerClient(() => {
    throw new Error("unsupported");
  });
  const remote = vi.fn();
  const health = vi.fn();
  const service = new ExecutionOrchestrator(local, remote, health);
  const actual = await service.execute(
    () => snapshot(),
    new AbortController().signal,
  );
  expect(actual.local?.output).toEqual({ kind: "money", minorUnits: 220000 });
  expect(actual.local?.metadata.method).toBe("Main Thread");
  expect(remote).not.toHaveBeenCalled();
  expect(health).not.toHaveBeenCalled();
  vi.spyOn(local, "run").mockRejectedValueOnce(new Error("private-error"));
  const failure = await service.execute(
    () => snapshot(),
    new AbortController().signal,
  );
  expect(failure.status).toBe("failed");
  expect(failure.error).not.toContain("private-error");
  expect(remote).not.toHaveBeenCalled();
  service.dispose();
});
test("revalidates current approval after health check, not the old plan", async () => {
  const input = snapshot("occupation_benchmark");
  input.parameters = { occupation_category: "student" };
  input.approval = approvalKey("occupation_benchmark", input.parameters);
  const remote = vi.fn();
  const health = vi.fn(async () => {
    input.parameters = { occupation_category: "salaried" };
  });
  const service = new ExecutionOrchestrator(
    new LocalWorkerClient(),
    remote,
    health,
  );
  expect(service.evaluate(input).outcome).toBe("REMOTE");
  const actual = await service.execute(
    () => input,
    new AbortController().signal,
  );
  expect(actual.decision.outcome).toBe("BLOCKED");
  expect(remote).not.toHaveBeenCalled();
  service.dispose();
});
test("blocked plans do not call health or remote; unreachable backend prevents dispatch", async () => {
  const remote = vi.fn();
  const health = vi.fn().mockRejectedValue(new Error("offline"));
  const service = new ExecutionOrchestrator(
    new LocalWorkerClient(),
    remote,
    health,
  );
  const input = snapshot("savings_benchmark");
  input.parameters = { monthlyIncome: "5000" };
  expect(
    (await service.execute(() => input, new AbortController().signal)).status,
  ).toBe("blocked");
  expect(health).not.toHaveBeenCalled();
  input.parameters = {};
  expect(
    (await service.execute(() => input, new AbortController().signal)).status,
  ).toBe("unavailable");
  expect(remote).not.toHaveBeenCalled();
  service.dispose();
});
test("remote orchestration passes only validated parameters and records actual results", async () => {
  const remote = vi.fn().mockResolvedValue({
    result: result(),
    requestBytes: 47,
    responseBytes: 500,
    clientDurationMs: 2,
  } as RemoteExecution);
  const service = new ExecutionOrchestrator(
    new LocalWorkerClient(),
    remote,
    vi.fn().mockResolvedValue(undefined),
  );
  const actual = await service.execute(
    () => snapshot("savings_benchmark"),
    new AbortController().signal,
  );
  expect(actual.remote?.result.task_id).toBe("savings_benchmark");
  expect(remote.mock.calls[0].slice(0, 2)).toEqual(["savings_benchmark", {}]);
  service.dispose();
});
test("cancellation after health check prevents remote dispatch", async () => {
  const controller = new AbortController();
  const remote = vi.fn();
  const service = new ExecutionOrchestrator(
    new LocalWorkerClient(),
    remote,
    vi.fn(async () => {
      controller.abort();
    }),
  );
  expect(
    (
      await service.execute(
        () => snapshot("savings_benchmark"),
        controller.signal,
      )
    ).status,
  ).toBe("cancelled");
  expect(remote).not.toHaveBeenCalled();
  service.dispose();
});
test("actual local method can differ from proposed worker after initialization failure", async () => {
  const local = new LocalWorkerClient(() => {
    throw new Error("init failed");
  });
  const service = new ExecutionOrchestrator(local, vi.fn(), vi.fn());
  const input = snapshot();
  input.capabilities.webWorker = true;
  const actual = await service.execute(
    () => input,
    new AbortController().signal,
  );
  expect(actual.decision.method).toBe("Web Worker");
  expect(actual.local?.metadata.method).toBe("Main Thread");
  expect(actual.local?.output).toEqual(
    executeLocal(
      "monthlySavings",
      { monthlyIncome: 500000, monthlyExpenses: 280000 },
      "Main Thread",
    ).output,
  );
  service.dispose();
});
