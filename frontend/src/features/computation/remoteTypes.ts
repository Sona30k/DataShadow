export type RemoteTaskId =
  | "savings_benchmark"
  | "expense_benchmark"
  | "occupation_benchmark"
  | "regional_benchmark"
  | "income_band_benchmark"
  | "age_group_benchmark";
export type OccupationCategory =
  | "student"
  | "salaried"
  | "self_employed"
  | "other";
export type RegionCategory =
  | "demo_north"
  | "demo_south"
  | "demo_east"
  | "demo_west";
export type IncomeBand =
  | "below_2000"
  | "2000_4000"
  | "4000_6000"
  | "6000_10000"
  | "10000_plus";
export type AgeGroup = "under_18" | "18_25" | "26_40" | "41_60" | "61_plus";
export type RemotePayload =
  | {
      task_id: "income_band_benchmark";
      parameters: { income_band: IncomeBand };
    }
  | { task_id: "age_group_benchmark"; parameters: { age_group: AgeGroup } }
  | {
      task_id: "savings_benchmark" | "expense_benchmark";
      parameters: Record<string, never>;
    }
  | {
      task_id: "occupation_benchmark";
      parameters: { occupation_category: OccupationCategory };
    }
  | {
      task_id: "regional_benchmark";
      parameters: { region_category: RegionCategory };
    };
export interface DatasetInfo {
  id: string;
  name: string;
  version: string;
  provenance: string;
  synthetic: true;
}
export interface RemoteTask {
  task_id: RemoteTaskId;
  name: string;
  description: string;
  location: "REMOTE";
  reason: string;
  parameters: Record<string, string[]>;
  output_schema: "rate" | "occupation" | "region";
  dataset: DatasetInfo;
}
export interface Statistics {
  mean: number;
  median: number;
  q1: number;
  q3: number;
  unit: "percent" | "CU";
}
export type RateOutput = {
  kind: "rate";
  metric: "savings_rate" | "expense_ratio";
  statistics: Statistics;
};
export type OccupationOutput = {
  kind: "occupation";
  savings_rate: Statistics;
  expense_ratio: Statistics;
};
export type RegionOutput = {
  kind: "region";
  monthly_expenses: Statistics;
  mean_expense_breakdown_cu: {
    housing: number;
    food: number;
    transport: number;
    other: number;
  };
};
interface RemoteMetadata {
  location: "REMOTE";
  server_duration_ms: number;
  timestamp: string;
  sample_size: number;
  dataset: DatasetInfo;
}
export type RemoteResult = RemoteMetadata &
  (
    | {
        task_id: "savings_benchmark" | "expense_benchmark";
        status: "completed";
        output: RateOutput;
        error: null;
      }
    | {
        task_id:
          | "occupation_benchmark"
          | "income_band_benchmark"
          | "age_group_benchmark";
        status: "completed";
        output: OccupationOutput;
        error: null;
      }
    | {
        task_id: "regional_benchmark";
        status: "completed";
        output: RegionOutput;
        error: null;
      }
    | {
        task_id: RemoteTaskId;
        status: "unavailable";
        output: null;
        error: { code: "INSUFFICIENT_DATA"; message: string };
      }
  );
export interface RemoteExecution {
  result: RemoteResult;
  clientDurationMs: number;
  requestBytes: number;
  responseBytes: number;
}
export interface RemoteHistoryEntry {
  id: string;
  taskId: RemoteTaskId;
  timestamp: string;
  location: "REMOTE";
  method: "HTTP";
  durationMs: number | null;
  clientDurationMs: number;
  requestBytes: number;
  status: "completed" | "unavailable" | "failed" | "cancelled";
}
