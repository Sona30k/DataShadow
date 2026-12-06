import { tasks, isTaskId, taskRegistry } from "../computation/taskRegistry";
import {
  remoteTaskIds,
  remoteTaskRegistry,
} from "../computation/remoteTaskRegistry";
import type { RemoteTaskId } from "../computation/remoteTypes";
import type { TaskCapability, UnifiedTaskId } from "./types";
const restrictions = [
  "LOCAL_PREFERRED",
  "REGISTERED_CONTRACT_ONLY",
  "EXACT_CATEGORY_APPROVAL",
  "NO_REMOTE_FAILURE_FALLBACK",
] as const;
export const unifiedTaskIds: UnifiedTaskId[] = [
  ...tasks.map((t) => t.id),
  ...remoteTaskIds,
];
export function capabilityFor(id: string): TaskCapability | undefined {
  if (isTaskId(id)) {
    const task = taskRegistry[id];
    return {
      id,
      name: task.name,
      description: task.description,
      requiredFields: task.requiredFields,
      supportedLocations: ["LOCAL"],
      localImplementation: true,
      remoteImplementation: false,
      worker: true,
      mainThread: true,
      serverResources: [],
      remoteParameters: [],
      categoryApprovalRequired: false,
      restrictions,
    };
  }
  if (!Object.hasOwn(remoteTaskRegistry, id)) return undefined;
  const task = remoteTaskRegistry[id as RemoteTaskId];
  return {
    id,
    name: task.name,
    description: task.description,
    requiredFields:
      id === "income_band_benchmark"
        ? ["monthlyIncome"]
        : id === "age_group_benchmark"
          ? ["age"]
          : task.parameter
            ? [task.parameter]
            : [],
    supportedLocations: ["REMOTE"],
    localImplementation: false,
    remoteImplementation: true,
    worker: false,
    mainThread: false,
    serverResources: ["Server-owned synthetic reference dataset"],
    remoteParameters: task.parameter ? [task.parameter] : [],
    categoryApprovalRequired: !!task.parameter,
    restrictions,
  };
}
