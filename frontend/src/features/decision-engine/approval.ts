import { approvalBinding } from "../transmission-guard/transmissionGuard";
import { previewRequest } from "../computation/remoteValidation";
import { remoteTaskRegistry } from "../computation/remoteTaskRegistry";
import type { RemoteTaskId } from "../computation/remoteTypes";
/** In-memory exact binding only. Never copy this value into decision/history metadata. */
export function approvalKey(
  taskId: RemoteTaskId,
  parameters: unknown,
): string | null {
  try {
    return approvalBinding(previewRequest(taskId, parameters).body);
  } catch {
    return null;
  }
}
export function transmissionApproved(
  taskId: RemoteTaskId,
  parameters: unknown,
  approval: string | null,
): boolean {
  if (!remoteTaskRegistry[taskId].parameter) return true;
  const key = approvalKey(taskId, parameters);
  return key !== null && approval !== null && key === approval;
}
