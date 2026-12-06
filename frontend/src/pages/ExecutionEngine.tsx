import { MinimizationPanel } from "../features/data-minimization/components/MinimizationPanel";
import { AutomaticExecutionPanel } from "../features/decision-engine/components/AutomaticExecutionPanel";
import type { useDecisionHistory } from "../features/decision-engine/decisionHistory";
import { useEffect, useState } from "react";
import { RemoteComputationPanel } from "../features/computation/components/RemoteComputationPanel";
import { Cpu } from "lucide-react";
import type { PersonalData } from "../types/personal-data";
import { fields } from "../features/data-input/model";
import { classifyField } from "../features/classification/classifier";
import { ClassificationBadge } from "../features/classification/components/ClassificationBadge";
import {
  tasks,
  taskRegistry,
  fieldLabels,
} from "../features/computation/taskRegistry";
import { parseAmount } from "../features/computation/validation";
import type { TaskId } from "../features/computation/types";
import type { useLocalComputations } from "../features/computation/useLocalComputations";
import { ComputationTaskCard } from "../features/computation/components/ComputationTaskCard";
import { ComputationResults } from "../features/computation/components/ComputationResults";
import { ExecutionHistory } from "../features/computation/components/ExecutionHistory";
export function ExecutionEngine({
  data,
  engine,
  openInput,
  decisions,
  openInsights,
}: {
  openInsights?: () => void;
  decisions: ReturnType<typeof useDecisionHistory>;
  data: PersonalData;
  engine: ReturnType<typeof useLocalComputations>;
  openInput: () => void;
}) {
  const [mode, setMode] = useState<
    "automatic" | "local" | "remote" | "minimization"
  >("automatic");
  const [selected, setSelected] = useState<TaskId>("monthlySavings");
  const task = taskRegistry[selected];
  const cancel = engine.cancelPending;
  useEffect(() => () => cancel(), [cancel]);
  return (
    <div className="execution-page section-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">COMPUTE WHERE YOUR DATA LIVES</span>
          <h1>Execution Engine</h1>
          <p>
            Local tasks work offline after loading or successful cache
            installation. Remote tasks require the backend; unavailable
            authorized tasks can be deferred for fresh review.
          </p>
        </div>
      </div>
      <div
        className="execution-toolbar execution-tabs"
        role="group"
        aria-label="Execution location"
      >
        <button
          className={`button ${mode === "automatic" ? "primary" : "secondary"}`}
          aria-pressed={mode === "automatic"}
          onClick={() => {
            engine.cancelPending();
            setMode("automatic");
          }}
        >
          Automatic Execution
        </button>
        <button
          className={`button ${mode === "local" ? "primary" : "secondary"}`}
          aria-pressed={mode === "local"}
          onClick={() => setMode("local")}
        >
          Local Computation
        </button>
        <button
          className={`button ${mode === "remote" ? "primary" : "secondary"}`}
          aria-pressed={mode === "remote"}
          onClick={() => {
            engine.cancelPending();
            setMode("remote");
          }}
        >
          Remote Computation
        </button>
        <button
          className="button secondary"
          onClick={() => setMode("minimization")}
        >
          Data Minimization
        </button>
      </div>
      {openInsights && (
        <section className="panel hybrid-entry">
          <div>
            <h2>Composite execution · HYBRID</h2>
            <p>
              Local financial calculations + minimized remote references +
              browser-side reconstruction.
            </p>
          </div>
          <button className="button secondary" onClick={openInsights}>
            Open Personalized Insights
          </button>
        </section>
      )}
      {mode === "minimization" ? (
        <MinimizationPanel
          profile={{ ...data }}
          onExecution={(result) => decisions.record(result.decision, result)}
        />
      ) : mode === "automatic" ? (
        <AutomaticExecutionPanel
          profile={{ ...data }}
          localInputs={{
            monthlyIncome: data.monthlyIncome,
            monthlyExpenses: data.monthlyExpenses,
          }}
          history={decisions}
        />
      ) : mode === "remote" ? (
        <RemoteComputationPanel
          profile={{ ...data }}
          onHistory={engine.addHistory}
        />
      ) : (
        <>
          <div className="memory-notice">
            <Cpu size={23} />
            <div>
              <strong>Your financial information stays in this browser.</strong>
              <p>
                The local computation module initiates no backend requests.
                Worker messages stay inside the browser. Results are sensitive
                and held only in memory; local computation does not protect
                against every browser or device threat.
              </p>
            </div>
          </div>
          <section className="panel input-overview">
            <div className="panel-heading">
              <div>
                <h2>Input overview · {task.name}</h2>
                <p>Only the selected task’s required fields are used.</p>
              </div>
              <button className="button secondary" onClick={openInput}>
                Edit Data Input
              </button>
            </div>
            <div className="required-inputs">
              {task.requiredFields.map((field) => {
                const classification = classifyField(field, data[field]);
                const valid = parseAmount(data[field]) !== null;
                return (
                  <div key={field}>
                    <strong>{fieldLabels[field]}</strong>
                    <ClassificationBadge category={classification.category} />
                    <span>{classification.maskedValue}</span>
                    <span className={valid ? "small-label" : "error"}>
                      {valid
                        ? "Available"
                        : classification.isEmpty
                          ? "Missing"
                          : "Invalid amount"}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="muted excluded-fields">
              Excluded fields:{" "}
              {fields
                .filter(
                  (field) =>
                    !task.requiredFields.some(
                      (required) => required === field.key,
                    ),
                )
                .map((field) => field.label)
                .join(", ")}
              .
            </p>
            <p className="muted excluded-fields">
              Amounts are rounded to two decimal places (half up). No currency
              conversion is performed.
            </p>
          </section>
          <div className="execution-toolbar">
            <h2>Available computations · {tasks.length} local tasks</h2>
            <div className="playground-actions">
              <button
                className="button secondary"
                onClick={engine.clearResults}
              >
                Clear Results
              </button>
              <button
                className="button primary"
                disabled={engine.running}
                onClick={() => void engine.runAll()}
              >
                Run All Computations
              </button>
            </div>
          </div>
          <p className="muted" role="status">
            {engine.running
              ? "Running locally…"
              : "Ready for local computation."}
          </p>
          <div className="task-grid">
            {tasks.map((item) => (
              <ComputationTaskCard
                key={item.id}
                task={item}
                selected={item.id === selected}
                running={engine.running}
                onSelect={() => setSelected(item.id)}
                onRun={() => {
                  setSelected(item.id);
                  void engine.runTask(item.id);
                }}
              />
            ))}
          </div>
          <ComputationResults results={Object.values(engine.results)} />
        </>
      )}
      <ExecutionHistory
        history={engine.history}
        onClear={engine.clearHistory}
      />
      <p className="muted">
        Web Workers demonstrate execution outside the UI thread for heavier
        tasks. These lightweight calculations have no claimed worker speed
        advantage. Remote tasks use separate explicit requests; offline reload
        requires successful production application cache installation.
      </p>
    </div>
  );
}
