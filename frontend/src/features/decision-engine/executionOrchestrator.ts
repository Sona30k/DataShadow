import { recordBlocked } from "../../services/controlledApi";
import { previewRequest } from "../computation/remoteValidation";
import { LocalWorkerClient } from "../computation/workerClient";
import { executeRemote, RemoteFailure } from "../computation/remoteExecutor";
import { getHealth } from "../../services/api";
import { extractRequiredFields } from "../computation/validation";
import { isTaskId } from "../computation/taskRegistry";
import { buildRemotePayload } from "../computation/remoteValidation";
import type { RemoteTaskId } from "../computation/remoteTypes";
import { evaluateExecution } from "./decisionEngine";
import type { ExecutionSnapshot, OrchestratedExecution } from "./types";
export class ExecutionOrchestrator {
  constructor(
    private local = new LocalWorkerClient(),
    private remote = executeRemote,
    private health = getHealth,
  ) {}
  evaluate(snapshot: ExecutionSnapshot) {
    return evaluateExecution(snapshot);
  }
  async execute(
    readCurrent: () => ExecutionSnapshot,
    signal: AbortSignal,
  ): Promise<OrchestratedExecution> {
    let snapshot = readCurrent();
    let decision = this.evaluate(snapshot);
    try {
      // Only otherwise-permitted remote plans perform a bodyless health recheck.
      if (
        snapshot.connectivity.state !== "OFFLINE" &&
        (decision.outcome === "REMOTE" ||
          (decision.outcome === "UNAVAILABLE" &&
            decision.reasons.includes("BACKEND_UNAVAILABLE")))
      ) {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) controller.abort();
        const timer = setTimeout(abort, 4000);
        let backend: ExecutionSnapshot["connectivity"]["backend"] =
          "unavailable";
        try {
          await this.health(controller.signal);
          backend = "available";
        } catch {
          /* No raw network errors in metadata. */
        } finally {
          clearTimeout(timer);
          signal.removeEventListener("abort", abort);
        }
        snapshot = readCurrent();
        snapshot = {
          ...snapshot,
          connectivity: { ...snapshot.connectivity, backend },
        };
        decision = this.evaluate(snapshot);
      }
      if (signal.aborted)
        return {
          decision,
          status: "cancelled",
          error: "Automatic execution cancelled.",
        };
      if (decision.outcome === "LOCAL" && isTaskId(snapshot.taskId)) {
        const result = await this.local.run(
          snapshot.taskId,
          extractRequiredFields(snapshot.taskId, snapshot.localInputs),
          signal,
        );
        return { decision, local: result, status: result.status };
      }
      if (decision.outcome === "REMOTE") {
        const payload = buildRemotePayload(
          snapshot.taskId as RemoteTaskId,
          snapshot.parameters,
        );
        const remote = await this.remote(
          payload.task_id,
          payload.parameters,
          signal,
          undefined,
          snapshot.approval,
          snapshot.plan,
        );
        return { decision, remote, status: remote.result.status };
      }
      if (decision.outcome === "BLOCKED" && !isTaskId(snapshot.taskId)) {
        try {
          recordBlocked({
            endpoint: "/api/computations/remote/execute",
            method: "POST",
            body: previewRequest(
              snapshot.taskId as RemoteTaskId,
              snapshot.parameters,
            ).body,
            approval: snapshot.approval,
            plan: snapshot.plan,
          });
        } catch {
          recordBlocked({
            endpoint: "/api/computations/remote/execute",
            method: "POST",
            body: "{}",
          });
        }
      }
      return {
        decision,
        status: decision.outcome === "BLOCKED" ? "blocked" : "unavailable",
      };
    } catch (error) {
      return {
        decision,
        status: signal.aborted ? "cancelled" : "failed",
        error:
          error instanceof RemoteFailure
            ? error.message
            : "Automatic execution failed. No alternate execution location was used.",
      };
    }
  }
  dispose() {
    this.local.dispose();
  }
}
