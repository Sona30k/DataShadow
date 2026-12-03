import type { FinancialSummary, Money, Percentage } from "./types";
function safe(value: bigint): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) throw new Error("Unsafe computed value");
  return result;
}
const money = (minorUnits: bigint, projection?: true): Money => ({
  kind: "money",
  minorUnits: safe(minorUnits),
  ...(projection ? { projection } : {}),
});
export function monthlySavings(income: number, expenses: number): Money {
  return money(BigInt(income) - BigInt(expenses));
}
function percentage(numerator: bigint, denominator: number): Percentage {
  if (denominator === 0)
    return {
      kind: "unavailable",
      reason: "Percentage unavailable because monthly income is zero.",
    };
  const negative = numerator < 0n;
  const scaled = (negative ? -numerator : numerator) * 10000n;
  const divisor = BigInt(denominator);
  const rounded = (scaled + divisor / 2n) / divisor;
  return {
    kind: "percentage",
    basisPoints: safe(negative ? -rounded : rounded),
  };
}
export function savingsRate(income: number, expenses: number): Percentage {
  return percentage(BigInt(income) - BigInt(expenses), income);
}
export function expenseRatio(income: number, expenses: number): Percentage {
  return percentage(BigInt(expenses), income);
}
export function annualIncome(income: number): Money {
  return money(BigInt(income) * 12n, true);
}
export function annualSavings(income: number, expenses: number): Money {
  return money(BigInt(monthlySavings(income, expenses).minorUnits) * 12n, true);
}
export function financialSummary(
  income: number,
  expenses: number,
): FinancialSummary {
  return {
    kind: "summary",
    monthlyIncome: money(BigInt(income)),
    monthlyExpenses: money(BigInt(expenses)),
    monthlySavings: monthlySavings(income, expenses),
    savingsRate: savingsRate(income, expenses),
    expenseRatio: expenseRatio(income, expenses),
    annualIncome: annualIncome(income),
    annualSavings: annualSavings(income, expenses),
  };
}
