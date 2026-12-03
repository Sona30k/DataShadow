import type { ComputationTask, TaskId, ValidatedInput } from "./types";
import * as financial from "./financialComputations";
const both = ["monthlyIncome", "monthlyExpenses"] as const;
function amount(input: ValidatedInput, field: keyof ValidatedInput): number {
  const value = input[field];
  if (value === undefined) throw new Error("Missing validated field");
  return value;
}
const common = {
  optionalFields: [],
  location: "LOCAL",
  validation:
    "Non-negative finite decimal amounts, rounded to minor units. Percentages require non-zero income.",
} as const;
export const taskRegistry: { [K in TaskId]: ComputationTask<K> } = {
  monthlySavings: {
    ...common,
    id: "monthlySavings",
    name: "Monthly Savings",
    description: "Monthly income minus monthly expenses.",
    requiredFields: both,
    outputType: "money",
    compute: (input) =>
      financial.monthlySavings(
        amount(input, "monthlyIncome"),
        amount(input, "monthlyExpenses"),
      ),
  },
  savingsRate: {
    ...common,
    id: "savingsRate",
    name: "Savings Rate",
    description: "The percentage of income remaining after expenses.",
    requiredFields: both,
    outputType: "percentage",
    compute: (input) =>
      financial.savingsRate(
        amount(input, "monthlyIncome"),
        amount(input, "monthlyExpenses"),
      ),
  },
  expenseRatio: {
    ...common,
    id: "expenseRatio",
    name: "Expense Ratio",
    description: "Monthly expenses as a percentage of income.",
    requiredFields: both,
    outputType: "percentage",
    compute: (input) =>
      financial.expenseRatio(
        amount(input, "monthlyIncome"),
        amount(input, "monthlyExpenses"),
      ),
  },
  annualIncome: {
    ...common,
    id: "annualIncome",
    name: "Annual Income Projection",
    description: "Monthly income × 12, assuming it remains constant.",
    requiredFields: ["monthlyIncome"],
    outputType: "money",
    compute: (input) => financial.annualIncome(amount(input, "monthlyIncome")),
  },
  annualSavings: {
    ...common,
    id: "annualSavings",
    name: "Annual Savings Projection",
    description:
      "Monthly savings × 12, assuming monthly values remain constant.",
    requiredFields: both,
    outputType: "money",
    compute: (input) =>
      financial.annualSavings(
        amount(input, "monthlyIncome"),
        amount(input, "monthlyExpenses"),
      ),
  },
  financialSummary: {
    ...common,
    id: "financialSummary",
    name: "Financial Summary",
    description: "All six financial measures with income and expenses.",
    requiredFields: both,
    outputType: "summary",
    compute: (input) =>
      financial.financialSummary(
        amount(input, "monthlyIncome"),
        amount(input, "monthlyExpenses"),
      ),
  },
};
export const tasks = Object.values(taskRegistry);
export function isTaskId(id: unknown): id is TaskId {
  return typeof id === "string" && Object.hasOwn(taskRegistry, id);
}
export const fieldLabels = {
  monthlyIncome: "Monthly income",
  monthlyExpenses: "Monthly expenses",
} as const;
