import type { RemoteTaskId } from "./remoteTypes";
// Client contracts, not reference data. Server catalog supplies dataset provenance.
export const occupationCategories = [
  "student",
  "salaried",
  "self_employed",
  "other",
] as const;
export const regionCategories = [
  "demo_north",
  "demo_south",
  "demo_east",
  "demo_west",
] as const;
export const remoteTaskRegistry = {
  savings_benchmark: {
    name: "Savings Benchmark",
    description: "Mean, median and quartiles of fictional savings rates.",
    parameter: null,
    values: [],
    output: "rate",
  },
  expense_benchmark: {
    name: "Expense Benchmark",
    description: "Mean, median and quartiles of fictional expense ratios.",
    parameter: null,
    values: [],
    output: "rate",
  },
  occupation_benchmark: {
    name: "Occupation Benchmark",
    description:
      "Fictional savings and expenses for a selected occupation category.",
    parameter: "occupation_category",
    values: occupationCategories,
    output: "occupation",
  },
  regional_benchmark: {
    name: "Regional Benchmark",
    description: "Fictional regional expenses and category breakdowns in CU.",
    parameter: "region_category",
    values: regionCategories,
    output: "region",
  },
} as const;
export const remoteTaskIds = Object.keys(remoteTaskRegistry) as RemoteTaskId[];
