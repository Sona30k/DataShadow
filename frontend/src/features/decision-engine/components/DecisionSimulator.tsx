import { useState } from "react";
import { applyDecisionPolicy } from "../decisionPolicy";
import type { DecisionContext, TaskCapability } from "../types";
const defaults = {
  local: true,
  worker: true,
  main: true,
  backend: true,
  resource: false,
  inputs: true,
  permitted: true,
  approved: true,
  unknown: false,
};
type Settings = typeof defaults;
const scenarios: Record<string, Partial<Settings>> = {
  "Sensitive local calculation": {},
  "Worker unavailable, local fallback": { worker: false },
  "Server-dependent remote task": { local: false, resource: true },
  "Backend unavailable": { local: false, resource: true, backend: false },
  "Unauthorized remote field": {
    local: false,
    resource: true,
    permitted: false,
  },
  "Missing required input": { inputs: false },
  "Unknown remote data": { local: false, resource: true, unknown: true },
  "Both locations, prefer local": {},
};
export function DecisionSimulator() {
  const [settings, setSettings] = useState(defaults);
  const [result, setResult] =
    useState<ReturnType<typeof applyDecisionPolicy>>();
  const simulate = () => {
    const task: TaskCapability = {
      id: "synthetic-demo",
      name: "Synthetic demonstration task",
      description: "Simulation only",
      requiredFields: ["syntheticField"],
      supportedLocations: ["LOCAL", "REMOTE"],
      localImplementation: settings.local,
      remoteImplementation: true,
      worker: true,
      mainThread: true,
      serverResources: settings.resource ? ["Synthetic server resource"] : [],
      remoteParameters: ["syntheticCategory"],
      categoryApprovalRequired: true,
      restrictions: [
        "LOCAL_PREFERRED",
        "REGISTERED_CONTRACT_ONLY",
        "EXACT_CATEGORY_APPROVAL",
        "NO_REMOTE_FAILURE_FALLBACK",
      ],
    };
    const context: DecisionContext = {
      inputs: [
        {
          field: "syntheticField",
          valid: settings.inputs,
          category: "SENSITIVE",
        },
      ],
      capabilities: { webWorker: settings.worker, mainThread: settings.main },
      connectivity: {
        browserOnline: true,
        backend: settings.backend ? "available" : "unavailable",
      },
      remoteContract: settings.unknown
        ? "unknown"
        : settings.permitted
          ? "valid"
          : "unauthorized",
      categoryApproved: settings.approved,
    };
    setResult(applyDecisionPolicy(task, context));
  };
  return (
    <section
      className="panel decision-simulator"
      aria-label="Decision Simulator"
    >
      <h2>Decision Simulator</h2>
      <p>
        Synthetic conditions only. Uses the same policy; cannot execute tasks,
        send requests, or change production permissions. Simulation decisions do
        not enter session history.
      </p>
      <label>
        Example scenario
        <select
          aria-label="Example scenario"
          onChange={(event) => {
            setSettings({ ...defaults, ...scenarios[event.target.value] });
            setResult(undefined);
          }}
        >
          {Object.keys(scenarios).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <div className="simulator-controls">
        {(Object.keys(settings) as (keyof Settings)[]).map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(event) => {
                setSettings({ ...settings, [key]: event.target.checked });
                setResult(undefined);
              }}
            />
            {
              {
                local: "Simulated local implementation",
                worker: "Simulated Web Worker support",
                main: "Simulated main-thread fallback",
                backend: "Simulated backend available",
                resource: "Simulated server resource required",
                inputs: "Simulated required inputs available",
                permitted: "Simulated permitted remote contract",
                approved: "Simulated category approval",
                unknown: "Simulated unknown remote data",
              }[key]
            }
          </label>
        ))}
      </div>
      <button className="button secondary" onClick={simulate}>
        Simulate Decision
      </button>
      {result && (
        <div role="status">
          <h3>Simulated decision: {result.outcome}</h3>
          <p>{result.explanation}</p>
          <p>{result.reasons.join(", ")}</p>
          <ol>
            {result.trace.map((step, i) => (
              <li key={i}>
                {step.rule}: {step.status} — {step.description}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
