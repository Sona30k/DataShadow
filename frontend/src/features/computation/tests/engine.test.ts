import { expect, test } from "vitest";
import * as financial from "../financialComputations";
import {
  MAX_MINOR_UNITS,
  extractRequiredFields,
  parseAmount,
  validateInput,
} from "../validation";
import { isTaskId, taskRegistry, tasks } from "../taskRegistry";
import { executeLocal } from "../localExecutor";
import { handleWorkerMessage } from "../workerProtocol";
import { formatHundredths } from "../components/ComputationResults";
import { sampleData } from "../../data-input/model";
test("six registered calculations produce actual sample outputs", () => {
  expect(tasks).toHaveLength(6);
  expect(isTaskId("financialSummary")).toBe(true);
  expect(isTaskId("unknown")).toBe(false);
  expect(isTaskId("toString")).toBe(false);
  expect(financial.monthlySavings(500000, 280000)).toEqual({
    kind: "money",
    minorUnits: 220000,
  });
  expect(financial.savingsRate(500000, 280000)).toEqual({
    kind: "percentage",
    basisPoints: 4400,
  });
  expect(financial.expenseRatio(500000, 280000)).toEqual({
    kind: "percentage",
    basisPoints: 5600,
  });
  expect(financial.annualIncome(500000)).toEqual({
    kind: "money",
    minorUnits: 6000000,
    projection: true,
  });
  expect(financial.annualSavings(500000, 280000)).toEqual({
    kind: "money",
    minorUnits: 2640000,
    projection: true,
  });
  const summary = financial.financialSummary(500000, 280000);
  expect(summary.monthlySavings).toEqual(
    financial.monthlySavings(500000, 280000),
  );
  expect(summary.savingsRate).toEqual(financial.savingsRate(500000, 280000));
  expect(summary.expenseRatio).toEqual(financial.expenseRatio(500000, 280000));
  expect(summary.annualIncome).toEqual(financial.annualIncome(500000));
  expect(summary.annualSavings).toEqual(
    financial.annualSavings(500000, 280000),
  );
  expect(summary.monthlyIncome.minorUnits).toBe(500000);
  expect(summary.monthlyExpenses.minorUnits).toBe(280000);
});
test.each([
  undefined,
  null,
  "",
  " ",
  true,
  {},
  NaN,
  Infinity,
  -Infinity,
  -1,
  "-0.01",
  "1e3",
  "0x10",
  "12abc",
  "1,000",
  "1.2.3",
  ".",
  "9".repeat(100),
])("rejects invalid amount case %#", (value) =>
  expect(parseAmount(value)).toBeNull(),
);
test("missing inputs produce sanitized errors", () => {
  const result = validateInput("monthlySavings", {
    monthlyIncome: "secret-value",
  });
  expect(result.ok).toBe(false);
  expect(JSON.stringify(result)).not.toContain("secret-value");
  if (!result.ok)
    expect(result.error.fields).toEqual(["monthlyIncome", "monthlyExpenses"]);
});
test("decimal amounts round half up without binary precision drift", () => {
  expect(parseAmount("1.005")).toBe(101);
  expect(parseAmount(1.005)).toBe(101);
  expect(parseAmount("0.004")).toBe(0);
  expect(
    financial.monthlySavings(parseAmount("0.30")!, parseAmount("0.10")!)
      .minorUnits,
  ).toBe(20);
  expect(financial.savingsRate(3, 2)).toEqual({
    kind: "percentage",
    basisPoints: 3333,
  });
  expect(formatHundredths(Number.MAX_SAFE_INTEGER)).toBe(
    "90,071,992,547,409.91",
  );
  expect(formatHundredths(-123)).toBe("-1.23");
});
test("zero income is unavailable for percentages; zero expenses and negative savings work", () => {
  expect(financial.savingsRate(0, 0).kind).toBe("unavailable");
  expect(financial.expenseRatio(0, 100).kind).toBe("unavailable");
  expect(financial.monthlySavings(0, 0).minorUnits).toBe(0);
  expect(financial.savingsRate(100, 0)).toEqual({
    kind: "percentage",
    basisPoints: 10000,
  });
  expect(financial.monthlySavings(100, 200).minorUnits).toBe(-100);
  expect(financial.annualSavings(100, 200).minorUnits).toBe(-1200);
  expect(financial.savingsRate(100, 200)).toEqual({
    kind: "percentage",
    basisPoints: -10000,
  });
  expect(financial.financialSummary(0, 100).expenseRatio.kind).toBe(
    "unavailable",
  );
});
test("unsafe inputs and results are rejected without Infinity or raw errors", () => {
  expect(parseAmount(String(Number.MAX_SAFE_INTEGER))).toBeNull();
  const result = executeLocal(
    "expenseRatio",
    { monthlyIncome: 1, monthlyExpenses: MAX_MINOR_UNITS },
    "Main Thread",
  );
  expect(result.status).toBe("failed");
  expect(result.error?.code).toBe("EXECUTION");
  expect(result.metadata.durationMs).toBeGreaterThanOrEqual(0);
});
test("extract only required fields without modifying the profile", () => {
  const profile = Object.freeze({ ...sampleData });
  expect(extractRequiredFields("annualIncome", profile)).toEqual({
    monthlyIncome: "5000",
  });
  expect(extractRequiredFields("monthlySavings", profile)).toEqual({
    monthlyIncome: "5000",
    monthlyExpenses: "2800",
  });
  expect(profile).toEqual(sampleData);
  expect(taskRegistry.annualIncome.location).toBe("LOCAL");
});
test("classification metadata contains field sensitivity but no raw profile data", () => {
  const result = executeLocal(
    "monthlySavings",
    { monthlyIncome: 500000, monthlyExpenses: 280000 },
    "Main Thread",
  );
  expect(result.metadata.inputSensitivity).toEqual([
    { field: "monthlyIncome", category: "SENSITIVE", level: "L2" },
    { field: "monthlyExpenses", category: "SENSITIVE", level: "L2" },
  ]);
  expect(result.metadata.derivedSensitivity).toBe("SENSITIVE");
  expect(result.metadata).toEqual({
    location: "LOCAL",
    method: "Main Thread",
    durationMs: expect.any(Number),
    timestamp: expect.any(String),
    inputFields: ["monthlyIncome", "monthlyExpenses"],
    inputSensitivity: [
      { field: "monthlyIncome", category: "SENSITIVE", level: "L2" },
      { field: "monthlyExpenses", category: "SENSITIVE", level: "L2" },
    ],
    derivedSensitivity: "SENSITIVE",
  });
});
test("worker protocol executes validated messages and rejects unknown or invalid requests", () => {
  const good = {
    type: "execute",
    requestId: "test-1",
    taskId: "annualIncome",
    input: { monthlyIncome: 500000 },
  };
  const response = handleWorkerMessage(good);
  expect(response.type).toBe("result");
  if (response.type === "result") {
    expect(response.result.taskId).toBe("annualIncome");
    expect(response.result.metadata.method).toBe("Web Worker");
    expect(response.result.status).toBe("completed");
  }
  for (const bad of [
    null,
    {},
    { ...good, type: "other" },
    { ...good, input: { monthlyIncome: NaN } },
    { ...good, input: { monthlyIncome: -1 } },
    { ...good, input: { monthlyIncome: 1.5 } },
    { ...good, input: { monthlyIncome: 500000, email: "secret@example.com" } },
    { ...good, input: { monthlyIncome: "5000" } },
    { ...good, secret: "private" },
    { ...good, taskId: "unknown" },
  ]) {
    const result = handleWorkerMessage(bad);
    expect(result.type).toBe("error");
    expect(JSON.stringify(result)).not.toContain("secret@example.com");
  }
});
