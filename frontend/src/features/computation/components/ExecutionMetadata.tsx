import { taskRegistry, fieldLabels } from "../taskRegistry";
import type { ComputationResult } from "../types";
export function ExecutionMetadata({ result }: { result: ComputationResult }) {
  const meta = result.metadata;
  return (
    <details className="execution-details">
      <summary>Execution metadata & input privacy</summary>
      <dl>
        <dt>Task</dt>
        <dd>{taskRegistry[result.taskId].name}</dd>
        <dt>Location / method</dt>
        <dd>Browser · {meta.method}</dd>
        <dt>Status</dt>
        <dd>{result.status}</dd>
        <dt>Computation duration</dt>
        <dd>
          {meta.durationMs === null
            ? "Not executed"
            : `${meta.durationMs.toFixed(3)} ms (computation only, excludes worker startup and messaging)`}
        </dd>
        <dt>Timestamp</dt>
        <dd>{new Date(meta.timestamp).toLocaleString()}</dd>
        <dt>Input fields used ({meta.inputFields.length})</dt>
        <dd>
          {meta.inputFields.map((field) => fieldLabels[field]).join(", ")}
        </dd>
        <dt>Input sensitivity</dt>
        <dd>
          {meta.inputSensitivity
            .map((item) => `${fieldLabels[item.field]}: ${item.category}`)
            .join("; ")}
        </dd>
        <dt>Derived output sensitivity</dt>
        <dd>SENSITIVE — not cleared for transmission</dd>
      </dl>
      {meta.fallbackReason && <p>{meta.fallbackReason}</p>}
    </details>
  );
}
