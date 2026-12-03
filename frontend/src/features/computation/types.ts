import type { Category, Level } from "../classification/types";
export type FinancialField = "monthlyIncome" | "monthlyExpenses";
export type ComputationInput = Partial<Record<FinancialField, unknown>>;
/** Validated amounts in integer minor units, never the entire profile. */
export type ValidatedInput = Partial<Record<FinancialField, number>>;
export type Money = { kind: "money"; minorUnits: number; projection?: true };
export type Percentage =
  | { kind: "percentage"; basisPoints: number }
  | { kind: "unavailable"; reason: string };
export interface FinancialSummary {
  kind: "summary";
  monthlyIncome: Money;
  monthlyExpenses: Money;
  monthlySavings: Money;
  savingsRate: Percentage;
  expenseRatio: Percentage;
  annualIncome: Money;
  annualSavings: Money;
}
export interface OutputByTask {
  monthlySavings: Money;
  savingsRate: Percentage;
  expenseRatio: Percentage;
  annualIncome: Money;
  annualSavings: Money;
  financialSummary: FinancialSummary;
}
export type TaskId = keyof OutputByTask;
export type ComputationStatus =
  | "completed"
  | "unavailable"
  | "failed"
  | "cancelled";
export type ExecutionMethod = "Web Worker" | "Main Thread";
export interface ComputationError {
  code:
    | "VALIDATION"
    | "UNKNOWN_TASK"
    | "INVALID_MESSAGE"
    | "EXECUTION"
    | "TIMEOUT"
    | "CANCELLED"
    | "WORKER_FAILED";
  message: string;
  fields?: FinancialField[];
}
export interface InputSensitivity {
  field: FinancialField;
  category: Category;
  level: Level;
}
export interface ExecutionMetadata {
  location: "LOCAL";
  method: ExecutionMethod;
  durationMs: number | null;
  timestamp: string;
  inputFields: FinancialField[];
  inputSensitivity: InputSensitivity[];
  derivedSensitivity: "SENSITIVE";
  fallbackReason?: string;
}
type ResultFor<K extends TaskId> = {
  taskId: K;
  metadata: ExecutionMetadata;
} & (
  | {
      status: "completed" | "unavailable";
      output: OutputByTask[K];
      error?: never;
    }
  | { status: "failed" | "cancelled"; output?: never; error: ComputationError }
);
export type ComputationResult = { [K in TaskId]: ResultFor<K> }[TaskId];
export interface ComputationTask<K extends TaskId = TaskId> {
  id: K;
  name: string;
  description: string;
  requiredFields: readonly FinancialField[];
  optionalFields: readonly FinancialField[];
  outputType: OutputByTask[K]["kind"];
  location: "LOCAL";
  validation: string;
  compute: (input: ValidatedInput) => OutputByTask[K];
}
export type HistoryEntry =
  | LocalHistoryEntry
  | import("./remoteTypes").RemoteHistoryEntry;
export interface LocalHistoryEntry {
  id: string;
  taskId: TaskId;
  timestamp: string;
  location: "LOCAL";
  method: ExecutionMethod;
  durationMs: number | null;
  status: ComputationStatus;
}
export interface WorkerRequest {
  type: "execute";
  requestId: string;
  taskId: TaskId;
  input: ValidatedInput;
}
export type WorkerResponse =
  | { type: "ready" }
  | { type: "result"; requestId: string; result: ComputationResult }
  | { type: "error"; requestId: string; error: ComputationError };
