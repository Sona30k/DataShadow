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
export const incomeBands = [
  "below_2000",
  "2000_4000",
  "4000_6000",
  "6000_10000",
  "10000_plus",
] as const;
export const ageGroups = [
  "under_18",
  "18_25",
  "26_40",
  "41_60",
  "61_plus",
] as const;
export const remoteTaskRegistry = {
  income_band_benchmark: {
    name: "Income Band Benchmark",
    description:
      "Synthetic savings and expense ratios for a locally derived income band.",
    parameter: "income_band",
    values: incomeBands,
    output: "occupation",
  },
  age_group_benchmark: {
    name: "Age Group Benchmark",
    description:
      "Synthetic savings and expense ratios for a locally derived age group.",
    parameter: "age_group",
    values: ageGroups,
    output: "occupation",
  },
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
