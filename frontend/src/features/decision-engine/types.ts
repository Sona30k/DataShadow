import type { TransmissionPlan } from "../data-minimization/minimizationEngine";
import type { Category } from "../classification/types";
import type {
  TaskId,
  ComputationInput,
  ComputationResult,
} from "../computation/types";
import type { RemoteTaskId, RemoteExecution } from "../computation/remoteTypes";
export type UnifiedTaskId = TaskId | RemoteTaskId;
export interface BrowserCapabilities {
  webWorker: boolean;
  mainThread: boolean;
}
export interface ConnectivityStatus {
  state?: import("../connectivity/connectivityManager").ConnectivityState;
  lastDurationMs?: number | null;
  browserOnline: boolean;
  backend: "checking" | "available" | "unavailable";
}
export type PrivacyConstraint =
  | "LOCAL_PREFERRED"
  | "REGISTERED_CONTRACT_ONLY"
  | "EXACT_CATEGORY_APPROVAL"
  | "NO_REMOTE_FAILURE_FALLBACK";
export interface TaskCapability {
  id: string;
  name: string;
  description: string;
  requiredFields: readonly string[];
  supportedLocations: readonly ("LOCAL" | "REMOTE")[];
  localImplementation: boolean;
  remoteImplementation: boolean;
  worker: boolean;
  mainThread: boolean;
  serverResources: readonly string[];
  remoteParameters: readonly string[];
  categoryApprovalRequired: boolean;
  restrictions: readonly PrivacyConstraint[];
}
export interface FieldMetadata {
  field: string;
  valid: boolean;
  category: Category;
}
export interface DecisionContext {
  inputs: readonly FieldMetadata[];
  capabilities: BrowserCapabilities;
  connectivity: ConnectivityStatus;
  remoteContract: "valid" | "missing" | "unauthorized" | "unknown";
  categoryApproved: boolean;
}
export type DecisionReason =
  | "UNREGISTERED_TASK"
  | "INPUTS_INVALID"
  | "LOCAL_PREFERRED"
  | "WORKER_SELECTED"
  | "MAIN_THREAD_SELECTED"
  | "SERVER_RESOURCE_REQUIRED"
  | "NO_IMPLEMENTATION"
  | "LOCAL_CAPABILITY_UNAVAILABLE"
  | "CONTRACT_REJECTED"
  | "UNKNOWN_REMOTE_DATA"
  | "APPROVAL_REQUIRED"
  | "BACKEND_UNAVAILABLE"
  | "REMOTE_ALLOWED";
export interface DecisionTrace {
  rule: string;
  status: "pass" | "fail" | "not-applicable";
  description: string;
}
export interface PolicyResult {
  outcome: "LOCAL" | "REMOTE" | "BLOCKED" | "UNAVAILABLE";
  method: "Web Worker" | "Main Thread" | "HTTP" | null;
  explanation: string;
  reasons: DecisionReason[];
  trace: DecisionTrace[];
}
export interface ExecutionDecision extends PolicyResult {
  id: string;
  taskId: UnifiedTaskId | "unsupported";
  taskName: string;
  timestamp: string;
  durationMs: number;
  inputs: FieldMetadata[];
  resources: string[];
  permittedRemoteParameters: string[];
  constraints: PrivacyConstraint[];
  environment: {
    capabilities: BrowserCapabilities;
    connectivity: ConnectivityStatus;
  };
}
/** Raw inputs remain outside DecisionContext and decision/history metadata. */
export interface ExecutionSnapshot {
  plan?: TransmissionPlan;
  taskId: string;
  localInputs: ComputationInput;
  parameters: unknown;
  approval: string | null;
  capabilities: BrowserCapabilities;
  connectivity: ConnectivityStatus;
}
export interface OrchestratedExecution {
  decision: ExecutionDecision;
  local?: ComputationResult;
  remote?: RemoteExecution;
  error?: string;
  status: "completed" | "unavailable" | "failed" | "cancelled" | "blocked";
}
export interface DecisionHistoryEntry {
  id: string;
  taskId: ExecutionDecision["taskId"];
  taskName: string;
  outcome: ExecutionDecision["outcome"];
  reasons: DecisionReason[];
  timestamp: string;
  durationMs: number;
  executionStatus?: OrchestratedExecution["status"];
  actualMethod?: "Web Worker" | "Main Thread" | "HTTP";
}
