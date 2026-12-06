import type { ComputationTask } from "../types";
import { fieldLabels } from "../taskRegistry";
export function ComputationTaskCard({
  task,
  selected,
  running,
  onSelect,
  onRun,
}: {
  task: ComputationTask;
  selected: boolean;
  running: boolean;
  onSelect: () => void;
  onRun: () => void;
}) {
  return (
    <article
      className={`panel content-card computation-task ${selected ? "selected-task" : ""}`}
    >
      <div className="card-content">
        <span className="small-label">LOCAL · BROWSER</span>
        <h3>{task.name}</h3>
        <p>{task.description}</p>
        <p className="muted">
          Required:{" "}
          {task.requiredFields.map((field) => fieldLabels[field]).join(", ")}
        </p>
      </div>
      <div className="action-group">
        <button
          className="button secondary"
          aria-pressed={selected}
          onClick={onSelect}
        >
          Inspect inputs<span className="sr-only"> for {task.name}</span>
        </button>
        <button className="button primary" aria-label={`Run Computation: ${task.name}`}
          disabled={running} onClick={onRun}>
          Run Computation<span className="sr-only">: {task.name}</span>
        </button>
      </div>
    </article>
  );
}
