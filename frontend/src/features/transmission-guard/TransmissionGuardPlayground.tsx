import { useState } from "react";
import { minimize } from "../data-minimization/minimizationEngine";
import {
  approvalBinding,
  validateTransmission,
  type GuardRequest,
} from "./transmissionGuard";
export const guardScenarios = [
  "Valid income-band request",
  "Valid age-group request",
  "Raw income included",
  "Raw age included",
  "Unauthorized account reference included",
  "Unknown extra parameter",
  "Invalid category",
  "Missing approval",
  "Changed payload after approval",
];
export function playgroundRequest(index: number): GuardRequest {
  const plan = minimize(
    index === 1 ? "age_group_benchmark" : "income_band_benchmark",
    () => (index === 1 ? "22" : "5000"),
    {},
    "synthetic-revision",
  );
  const request: GuardRequest = {
    endpoint: plan.endpoint,
    method: "POST",
    body: plan.body,
    plan,
    approval: approvalBinding(plan.body, plan.revision),
  };
  const payload = JSON.parse(plan.body);
  if (index === 2) payload.parameters.monthlyIncome = 5000;
  if (index === 3) payload.parameters.age = 22;
  if (index === 4) payload.parameters.accountReference = "SYNTHETIC-ACCOUNT";
  if (index === 5) payload.parameters.extra = "synthetic";
  if (index === 6) payload.parameters.income_band = "invalid";
  if (index === 7) request.approval = null;
  if (index === 8) payload.parameters.income_band = "6000_10000";
  request.body = JSON.stringify(payload);
  return request;
}
export function TransmissionGuardPlayground() {
  const [scenario, setScenario] = useState(0);
  const [result, setResult] = useState("");
  return (
    <section
      className="panel guard-playground"
      aria-label="Transmission Guard Playground"
    >
      <h2>Transmission Guard Playground</h2>
      <p>
        Synthetic examples only. Runs the production validation policy without
        any API client, activity recording or network requests.
      </p>
      <label>
        Scenario
        <select
          aria-label="Guard scenario"
          value={scenario}
          onChange={(e) => {
            setScenario(Number(e.target.value));
            setResult("");
          }}
        >
          {guardScenarios.map((s, i) => (
            <option value={i} key={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <button
        className="button secondary"
        onClick={() => {
          const r = validateTransmission(playgroundRequest(scenario));
          setResult(
            r.ok ? "PERMITTED (simulation only)" : `BLOCKED: ${r.reason}`,
          );
        }}
      >
        Validate synthetic scenario
      </button>
      <p role="status">{result}</p>
    </section>
  );
}
