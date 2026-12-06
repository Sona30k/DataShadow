import type { ExecutionDecision } from "../types";
export function DecisionResult({ decision }: { decision: ExecutionDecision }) {
  return (
    <section className="panel decision-result" aria-label="Execution decision">
      <h2>Decision: {decision.outcome}</h2>
      <p>{decision.explanation}</p>
      <p>
        Proposed method: {decision.method ?? "None"} · Decision time:{" "}
        {decision.durationMs.toFixed(3)} ms
      </p>
      <p>Reason codes: {decision.reasons.join(", ")}</p>
      <p>
        Required resources:{" "}
        {decision.resources.join(", ") || "Browser computation only"}
      </p>
      <p>Privacy constraints: {decision.constraints.join(", ")}</p>
      <p>
        Permitted remote parameter names:{" "}
        {decision.permittedRemoteParameters.join(", ") ||
          "None authorized by this decision"}
      </p>
      <ul>
        {decision.inputs.map((input) => (
          <li key={input.field}>
            {input.field} · {input.category} ·{" "}
            {input.valid ? "Available" : "Missing or invalid"}
          </li>
        ))}
      </ul>
      <details open>
        <summary>Decision trace — evaluated checks</summary>
        <ol>
          {decision.trace.map((step, i) => (
            <li key={i}>
              <strong>
                {step.rule} · {step.status}
              </strong>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </details>
      <p className="muted">
        Decision ID: {decision.id} ·{" "}
        {new Date(decision.timestamp).toLocaleString()}. Proposed capability is
        not proof of successful worker initialization; actual execution metadata
        is shown with results.
      </p>
    </section>
  );
}
