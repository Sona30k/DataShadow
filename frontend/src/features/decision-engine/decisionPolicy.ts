import type {
  DecisionContext,
  DecisionTrace,
  PolicyResult,
  TaskCapability,
  DecisionReason,
} from "./types";
/** Pure ordered rules. No I/O, raw values, clock, random values or executors. */
export function applyDecisionPolicy(
  task: TaskCapability | undefined,
  context: DecisionContext,
): PolicyResult {
  const trace: DecisionTrace[] = [];
  const step = (rule: string, passed: boolean, description: string) =>
    trace.push({ rule, status: passed ? "pass" : "fail", description });
  const na = (rule: string, description: string) =>
    trace.push({ rule, status: "not-applicable", description });
  const finish = (
    outcome: PolicyResult["outcome"],
    method: PolicyResult["method"],
    explanation: string,
    ...reasons: DecisionReason[]
  ): PolicyResult => ({
    outcome,
    method,
    explanation,
    reasons,
    trace: [
      ...trace,
      { rule: "I · Final decision", status: "pass", description: outcome },
    ],
  });
  step(
    "A · Registered task",
    !!task,
    task
      ? "Task exists in the capability catalog."
      : "Unsupported task. No execution permitted.",
  );
  if (!task)
    return finish(
      "BLOCKED",
      null,
      "Execution blocked because this task is not registered.",
      "UNREGISTERED_TASK",
    );
  const inputsValid = task.requiredFields.every((field) =>
    context.inputs.some((input) => input.field === field && input.valid),
  );
  step(
    "B · Required inputs",
    inputsValid,
    inputsValid
      ? "Required inputs are available and valid."
      : "Required inputs are missing or invalid. Values are not included in this trace.",
  );
  if (!inputsValid)
    return finish(
      "UNAVAILABLE",
      null,
      "Required inputs are missing or invalid.",
      "INPUTS_INVALID",
    );
  const serverRequired = task.serverResources.length > 0;
  step(
    "C · Local implementation",
    task.localImplementation,
    task.localImplementation
      ? "A local implementation is registered."
      : "No local implementation is registered.",
  );
  step(
    "C · Local resource sufficiency",
    !serverRequired,
    serverRequired
      ? "A server-owned resource is required."
      : "No server-owned resources are required.",
  );
  if (
    task.localImplementation &&
    task.supportedLocations.includes("LOCAL") &&
    !serverRequired
  ) {
    step(
      "C · Input classifications",
      true,
      "Sensitive, critical and unknown input may be processed locally. Classification is not transmission permission.",
    );
    const worker = task.worker && context.capabilities.webWorker;
    const main = task.mainThread && context.capabilities.mainThread;
    step(
      "D · Local capability",
      worker || main,
      worker
        ? "Web Worker supported; actual initialization is checked by the executor."
        : main
          ? "Main-thread local fallback is available."
          : "No supported local execution method is available.",
    );
    na(
      "E–H · Remote policy",
      "Local route selected or unavailable. No remote fallback is authorized.",
    );
    if (!worker && !main)
      return finish(
        "UNAVAILABLE",
        null,
        "No supported local execution method is available; remote fallback is not authorized.",
        "LOCAL_CAPABILITY_UNAVAILABLE",
      );
    return finish(
      "LOCAL",
      worker ? "Web Worker" : "Main Thread",
      "Local execution selected because the browser supports this computation and no server resources are required.",
      "LOCAL_PREFERRED",
      worker ? "WORKER_SELECTED" : "MAIN_THREAD_SELECTED",
    );
  }
  na("D · Local method", "Local execution cannot satisfy this task.");
  step(
    "E · Remote implementation",
    task.remoteImplementation && task.supportedLocations.includes("REMOTE"),
    "Remote execution requires a registered implementation.",
  );
  if (!task.remoteImplementation || !task.supportedLocations.includes("REMOTE"))
    return finish(
      "UNAVAILABLE",
      null,
      "No registered implementation can satisfy the required resources.",
      "NO_IMPLEMENTATION",
    );
  if (
    context.inputs.some(
      (input) =>
        task.remoteParameters.includes(input.field) &&
        input.category === "UNKNOWN",
    )
  ) {
    step(
      "F · Unknown remote classification",
      false,
      "Unknown remote input is not transmission permission.",
    );
    return finish(
      "BLOCKED",
      null,
      "Unknown remote data is not authorized for transmission.",
      "UNKNOWN_REMOTE_DATA",
    );
  }
  step(
    "F · Request contract",
    context.remoteContract === "valid",
    context.remoteContract === "valid"
      ? "Only registered, explicitly permitted request parameters are present."
      : "Proposed request is not authorized; no rejected fields or values are displayed.",
  );
  if (context.remoteContract !== "valid")
    return finish(
      "BLOCKED",
      null,
      "Execution blocked because the proposed request contains unauthorized or unknown data.",
      context.remoteContract === "unknown"
        ? "UNKNOWN_REMOTE_DATA"
        : "CONTRACT_REJECTED",
    );
  if (task.categoryApprovalRequired) {
    step(
      "G · Category approval",
      context.categoryApproved,
      context.categoryApproved
        ? "Approval matches this exact task and parameter payload."
        : "Explicit approval is required for this exact category request.",
    );
    if (!context.categoryApproved)
      return finish(
        "BLOCKED",
        null,
        "Approve transmission of the selected category before execution.",
        "APPROVAL_REQUIRED",
      );
  } else
    na("G · Category approval", "This task transmits no category parameters.");
  step(
    "H · Browser indicator (advisory)",
    true,
    context.connectivity.browserOnline
      ? "Browser reports online; this is not proof of backend reachability."
      : "Browser reports offline; this is advisory and does not override an actual backend check.",
  );
  if (context.connectivity.state)
    step(
      "H · Measured connectivity",
      context.connectivity.backend === "available",
      `Connectivity manager: ${context.connectivity.state}. Local execution remains independent of backend reachability.`,
    );
  step(
    "H · Backend availability",
    context.connectivity.backend === "available",
    context.connectivity.backend === "available"
      ? "Backend availability has been observed; execution rechecks it."
      : "Backend unavailable or not yet checked.",
  );
  if (context.connectivity.backend !== "available")
    return finish(
      "UNAVAILABLE",
      null,
      "Remote computation unavailable because the backend cannot currently be confirmed reachable.",
      "BACKEND_UNAVAILABLE",
    );
  return finish(
    "REMOTE",
    "HTTP",
    serverRequired
      ? "Remote execution selected because this task requires a server-owned reference dataset."
      : "Registered remote execution selected under its approved request contract.",
    ...(serverRequired ? ["SERVER_RESOURCE_REQUIRED" as const] : []),
    "REMOTE_ALLOWED",
  );
}
