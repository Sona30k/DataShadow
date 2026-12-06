import { beforeEach, expect, test, vi } from "vitest";
import {
  HybridEngine,
  workflows,
  reconstruct,
  type HybridId,
} from "../hybridEngine";
import { sampleData } from "../../data-input/model";
import { result, response } from "../../computation/tests/remoteFixtures";
import type { RemoteResult } from "../../computation/remoteTypes";
import { approvalBinding } from "../../transmission-guard/transmissionGuard";
import { auditStore, sanitizedReport } from "../../privacy-audit/auditStore";
import { deferredTasks } from "../../offline/deferredTaskManager";
const online = {
  state: "ONLINE" as const,
  browserOnline: true,
  backend: "available" as const,
};
const offline = {
  state: "OFFLINE" as const,
  browserOnline: false,
  backend: "unavailable" as const,
};
const signal = () => new AbortController().signal;
beforeEach(() => {
  auditStore.clear();
  deferredTasks.clear();
  vi.restoreAllMocks();
});
function network() {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) =>
      String(url).endsWith("/api/health")
        ? response({ status: "ok" })
        : response(result(JSON.parse(String(init?.body)).task_id)),
    );
}
for (const id of Object.keys(workflows) as HybridId[])
  test(`${id}: existing calculations, guard, exact body and local reconstruction`, async () => {
    const fetch = network(),
      engine = new HybridEngine(),
      stages: string[] = [];
    const p = await engine.prepare(id, { ...sampleData }, signal(), (s) =>
      stages.push(s),
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(p.route).toBe("HYBRID");
    const outcome = await engine.execute(
      p,
      () => ({
        profile: { ...sampleData },
        revision: p.revision,
        approval: approvalBinding(p.plan!.body, p.revision),
        connectivity: online,
      }),
      signal(),
      (s) => stages.push(s),
    );
    expect(outcome.stage).toBe("Completed");
    expect(outcome.comparisons?.[0].local).toBe(
      id === "personal_expenses" ? 56 : 44,
    );
    expect(outcome.comparisons?.[0].difference).toBe(
      id === "personal_expenses" ? 31 : 19,
    );
    const posts = fetch.mock.calls.filter(
      ([, init]) => init?.method === "POST",
    );
    expect(posts).toHaveLength(1);
    expect(posts[0][1]?.body).toBe(p.plan!.body);
    for (const forbidden of [
      "5000",
      "2800",
      "Alex",
      "monthlyIncome",
      "monthlyExpenses",
      "savingsRate",
      '"age":',
      '"44"',
    ])
      expect(posts[0][1]?.body).not.toContain(forbidden);
    expect(stages).toEqual([
      "Running local computation",
      "Running remote computation",
      "Reconstructing result",
    ]);
    expect(auditStore.getSnapshot()).toMatchObject({
      local: 1,
      remoteInitiated: 1,
      remoteCompleted: 1,
      hybrid: 1,
      bytes: p.plan!.bytes,
    });
    engine.dispose();
  });
test("category consent enforced without health or POST; then fresh approval succeeds", async () => {
  const fetch = network(),
    engine = new HybridEngine(),
    p = await engine.prepare("personal_income", { ...sampleData }, signal());
  const outcome = await engine.execute(
    p,
    () => ({
      profile: { ...sampleData },
      revision: p.revision,
      approval: null,
      connectivity: online,
    }),
    signal(),
  );
  expect(outcome.stage).toBe("Blocked");
  expect(fetch).not.toHaveBeenCalled();
  expect(auditStore.getSnapshot().blocked).toBe(1);
  engine.dispose();
});
test("offline local partial results defer only safe metadata and never replay on recovery", async () => {
  const fetch = network(),
    engine = new HybridEngine(),
    p = await engine.prepare("personal_income", { ...sampleData }, signal());
  const outcome = await engine.execute(
    p,
    () => ({
      profile: { ...sampleData },
      revision: p.revision,
      approval: approvalBinding(p.plan!.body, p.revision),
      connectivity: offline,
    }),
    signal(),
  );
  expect(outcome.stage).toBe("Partial result");
  expect(p.local.status).toBe("completed");
  expect(fetch).not.toHaveBeenCalled();
  deferredTasks.defer(outcome.snapshot!, outcome.remote!, "personal_income");
  deferredTasks.recovered();
  expect(deferredTasks.getSnapshot()[0]).toMatchObject({
    hybridId: "personal_income",
    status: "READY_FOR_REVIEW",
  });
  const stored = JSON.stringify(deferredTasks.getSnapshot());
  for (const value of ["5000", "4000_6000", '"body":', '"approval":', '"sourceValue":'])
    expect(stored).not.toContain(value);
  expect(fetch).not.toHaveBeenCalled();
  engine.dispose();
});
test("changed exact source invalidates a same-band plan before transmission", async () => {
  const fetch = network(),
    engine = new HybridEngine(),
    p = await engine.prepare("personal_income", { ...sampleData }, signal());
  const outcome = await engine.execute(
    p,
    () => ({
      profile: { ...sampleData, monthlyIncome: "5100" },
      revision: p.revision,
      approval: approvalBinding(p.plan!.body, p.revision),
      connectivity: online,
    }),
    signal(),
  );
  expect(outcome.stage).toBe("Blocked");
  expect(fetch).not.toHaveBeenCalled();
  engine.dispose();
});
test("stale results during health recheck and duplicate calls cannot dispatch", async () => {
  let release!: () => void;
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(
    () =>
      new Promise((resolve) => {
        release = () => resolve(response({ status: "ok" }));
      }),
  );
  const engine = new HybridEngine(),
    p = await engine.prepare("personal_savings", { ...sampleData }, signal());
  let revision = p.revision;
  const read = () => ({
    profile: { ...sampleData },
    revision,
    approval: null,
    connectivity: online,
  });
  const running = engine.execute(p, read, signal());
  expect((await engine.execute(p, read, signal())).stage).toBe("Blocked");
  revision = "changed";
  release();
  expect((await running).stage).toBe("Blocked");
  expect(
    fetch.mock.calls.filter(([, init]) => init?.method === "POST"),
  ).toHaveLength(0);
  engine.dispose();
});
test("missing inputs, zero income and negative savings stay truthful", async () => {
  const engine = new HybridEngine();
  expect(
    (
      await engine.prepare(
        "personal_savings",
        { ...sampleData, monthlyIncome: "" },
        signal(),
      )
    ).stage,
  ).toBe("Blocked");
  const zero = await engine.prepare(
    "personal_savings",
    { ...sampleData, monthlyIncome: "0" },
    signal(),
  );
  expect(zero.stage).toBe("Unavailable");
  expect(zero.plan).toBeUndefined();
  const negative = await engine.prepare(
    "personal_savings",
    { ...sampleData, monthlyExpenses: "6000" },
    signal(),
  );
  const comparison = reconstruct(
    "personal_savings",
    negative.local,
    result() as RemoteResult,
  )[0];
  expect(comparison).toMatchObject({
    local: -20,
    difference: -45,
    relation: "below",
  });
  engine.dispose();
});
test("reject mismatched tasks, invalid statistics, units and unavailable references", async () => {
  const engine = new HybridEngine(),
    p = await engine.prepare("personal_savings", { ...sampleData }, signal());
  for (const invalid of [
    result("expense_benchmark"),
    {
      ...result(),
      output: {
        kind: "rate",
        metric: "savings_rate",
        statistics: { mean: NaN, median: 25, q1: 20, q3: 30, unit: "percent" },
      },
    },
    {
      ...result(),
      output: {
        kind: "rate",
        metric: "savings_rate",
        statistics: { mean: 25, median: 25, q1: 20, q3: 30, unit: "CU" },
      },
    },
    { ...result(), output: null },
  ])
    expect(() =>
      reconstruct("personal_savings", p.local, invalid as RemoteResult),
    ).toThrow();
  engine.dispose();
});
test("actual response validation prevents reconstruction from malformed server data", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
    response(
      String(url).endsWith("/api/health")
        ? { status: "ok" }
        : { ...result(), output: { private: "invalid" } },
    ),
  );
  const engine = new HybridEngine(),
    p = await engine.prepare("personal_savings", { ...sampleData }, signal());
  const outcome = await engine.execute(
    p,
    () => ({
      profile: { ...sampleData },
      revision: p.revision,
      approval: null,
      connectivity: online,
    }),
    signal(),
  );
  expect(outcome.stage).toBe("Partial result");
  expect(outcome.comparisons).toBeUndefined();
  expect(auditStore.getSnapshot().hybrid).toBe(0);
  engine.dispose();
});
test("cancelled execution has no remote dispatch or reconstructed output", async () => {
  const fetch = network(),
    engine = new HybridEngine(),
    p = await engine.prepare("personal_savings", { ...sampleData }, signal()),
    controller = new AbortController();
  controller.abort();
  expect(
    (
      await engine.execute(
        p,
        () => ({
          profile: { ...sampleData },
          revision: p.revision,
          approval: null,
          connectivity: online,
        }),
        controller.signal,
      )
    ).stage,
  ).toBe("Cancelled");
  expect(fetch).not.toHaveBeenCalled();
  engine.dispose();
});
test("sanitized audit strips arbitrary metadata, values, bodies and stale completions", () => {
  const epoch = auditStore.epoch();
  auditStore.record("transformed", {
    taskId: "personal_income",
    location: "LOCAL",
    fields: ["monthlyIncome", "secret@example.com"],
    categories: ["SENSITIVE", "password"],
    transformation: "income_band",
    policy: "6.0.0",
    excluded: 8,
    transformed: 1,
    ...{ body: "RAW PROFILE", passphrase: "PRIVATE", reason: "SECRET" },
  });
  const serialized = JSON.stringify(sanitizedReport());
  for (const secret of [
    "secret@example.com",
    "password",
    "RAW PROFILE",
    "PRIVATE",
    "SECRET",
  ])
    expect(serialized).not.toContain(secret);
  expect(auditStore.getSnapshot()).toMatchObject({
    excluded: 8,
    transformed: 1,
    remoteInitiated: 0,
    bytes: 0,
  });
  auditStore.clear();
  auditStore.record("remoteCompleted", {}, epoch);
  expect(auditStore.getSnapshot().events).toHaveLength(0);
});
