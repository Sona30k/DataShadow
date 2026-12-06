import { classifyField } from "../classification/classifier";
import type { Category } from "../classification/types";
import {
  savingsRate,
  expenseRatio,
} from "../computation/financialComputations";
import { parseAmount } from "../computation/validation";
import { ageGroups, incomeBands } from "../computation/remoteTaskRegistry";
export const POLICY_VERSION = "6.0.0";
export const occupationAliases: Record<string, string> = {
  student: "student",
  pupil: "student",
  undergraduate: "student",
  salaried: "salaried",
  employee: "salaried",
  "software engineer": "salaried",
  "self employed": "self_employed",
  freelancer: "self_employed",
  entrepreneur: "self_employed",
  other: "other",
  retired: "other",
  unemployed: "other",
};
export function ageGroup(value: unknown) {
  if (
    !["string", "number"].includes(typeof value) ||
    !/^\d+$/.test(String(value).trim())
  )
    throw new Error("Age must be a whole number from 0 to 120.");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0 || n > 120)
    throw new Error("Age must be a whole number from 0 to 120.");
  return ageGroups[n < 18 ? 0 : n <= 25 ? 1 : n <= 40 ? 2 : n <= 60 ? 3 : 4];
}
export function incomeBand(value: unknown) {
  // Compare exact decimal CU before cent rounding; 1999.999 remains below 2000.
  if (parseAmount(value) === null)
    throw new Error(
      "Income must be a valid non-negative decimal within the supported range.",
    );
  const n = BigInt(String(value).trim().split(".")[0]);
  return incomeBands[
    n < 2000n ? 0 : n < 4000n ? 1 : n < 6000n ? 2 : n < 10000n ? 3 : 4
  ];
}
export function occupationGroup(value: unknown) {
  if (typeof value !== "string")
    throw new Error("Select and confirm an occupation category explicitly.");
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
  if (!Object.hasOwn(occupationAliases, key))
    throw new Error(
      "Ambiguous occupation: select and confirm a broad category explicitly.",
    );
  return occupationAliases[key];
}
export interface Transformation {
  id: string;
  sourceFields: readonly string[];
  inputTypes: readonly string[];
  validation: string;
  outputField: string;
  outputType: string;
  sensitivity: Category;
  explanation: string;
  tasks: readonly string[];
  version: string;
  transform: (source: Record<string, unknown>) => unknown;
}
const ratio = (source: Record<string, unknown>, savings: boolean) => {
  const income = parseAmount(source.monthlyIncome),
    expenses = parseAmount(source.monthlyExpenses);
  if (income === null || expenses === null)
    throw new Error("Valid financial amounts required.");
  const result = (savings ? savingsRate : expenseRatio)(income, expenses);
  if (result.kind !== "percentage")
    throw new Error("Ratio unavailable for zero income.");
  return result.basisPoints / 100;
};
export const transformationRegistry: Record<string, Transformation> =
  Object.fromEntries(
    [
      {
        id: "age_group",
        sourceFields: ["age"],
        outputField: "age_group",
        outputType: "category",
        sensitivity: "PERSONAL",
        validation: "Integer 0–120 inclusive.",
        explanation: "Exact age stays local; only the age group is proposed.",
        tasks: ["age_group_benchmark"],
        transform: (s: Record<string, unknown>) => ageGroup(s.age),
      },
      {
        id: "income_band",
        sourceFields: ["monthlyIncome"],
        outputField: "income_band",
        outputType: "category",
        sensitivity: "SENSITIVE",
        validation:
          "Non-negative decimal CU, bounded by local amount validation; compare before rounding.",
        explanation:
          "Exact monthly income remains in the browser. Lower band boundaries are inclusive; upper boundaries exclusive.",
        tasks: ["income_band_benchmark"],
        transform: (s: Record<string, unknown>) => incomeBand(s.monthlyIncome),
      },
      {
        id: "occupation_group",
        sourceFields: ["occupation"],
        outputField: "occupation_category",
        outputType: "category",
        sensitivity: "SENSITIVE",
        validation:
          "Explicit supported aliases only; otherwise manual confirmation required.",
        explanation:
          "A supported occupation alias proposes a broad category; review and approval remain required.",
        tasks: ["occupation_benchmark"],
        transform: (s: Record<string, unknown>) =>
          occupationGroup(s.occupation),
      },
      ...[true, false].map((savings) => ({
        id: savings ? "savings_rate" : "expense_ratio",
        sourceFields: ["monthlyIncome", "monthlyExpenses"],
        outputField: savings ? "savings_rate" : "expense_ratio",
        outputType: "number",
        sensitivity: "SENSITIVE",
        validation: "Existing local amount and ratio validation.",
        explanation:
          "Existing Phase 3 calculation; sensitive output stays local. No remote policy permits ratios.",
        tasks: [],
        transform: (s: Record<string, unknown>) => ratio(s, savings),
      })),
      {
        id: "field_exclusion",
        sourceFields: [],
        outputField: "none",
        outputType: "omission",
        sensitivity: "UNKNOWN",
        validation: "Omit any field not required by the selected policy.",
        explanation:
          "Unrelated values are omitted, not transformed for transmission.",
        tasks: ["*"],
        transform: () => undefined,
      },
    ].map((t) => [
      t.id,
      {
        ...t,
        inputTypes: ["string", "number"],
        version: POLICY_VERSION,
      } as Transformation,
    ]),
  );
export interface Lineage {
  sourceFields: string[];
  sourceCategories: Category[];
  transformationId: string;
  derivedField: string;
  derivedCategory: Category;
  version: string;
  reason: string;
}
export function transform(id: string, read: (field: string) => unknown) {
  const t = transformationRegistry[id];
  if (!Object.hasOwn(transformationRegistry, id))
    throw new Error("Unsupported transformation.");
  const source = Object.fromEntries(t.sourceFields.map((f) => [f, read(f)]));
  const categories = t.sourceFields.map(
    (f) => classifyField(f, source[f]).category,
  );
  if (categories.includes("UNKNOWN") || categories.includes("CRITICAL"))
    throw new Error(
      "Source classification is not permitted by transformation policy.",
    );
  const value = t.transform(source);
  const lineage: Lineage = {
    sourceFields: [...t.sourceFields],
    sourceCategories: categories,
    transformationId: id,
    derivedField: t.outputField,
    derivedCategory: t.sensitivity,
    version: t.version,
    reason: t.explanation,
  };
  return { value, lineage };
}
