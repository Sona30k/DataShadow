import type {
  ComputationResult,
  FinancialSummary,
  Money,
  Percentage,
} from "../types";
import { taskRegistry, fieldLabels } from "../taskRegistry";
import { ExecutionMetadata } from "./ExecutionMetadata";
export function formatHundredths(value: number): string {
  const integer = BigInt(value);
  const positive = integer < 0n ? -integer : integer;
  return `${integer < 0n ? "-" : ""}${new Intl.NumberFormat("en-US").format(positive / 100n)}.${String(positive % 100n).padStart(2, "0")}`;
}
function Metric({ value }: { value: Money | Percentage }) {
  return (
    <span>
      {value.kind === "unavailable"
        ? value.reason
        : value.kind === "money"
          ? `${formatHundredths(value.minorUnits)} CU`
          : `${formatHundredths(value.basisPoints)}%`}
    </span>
  );
}
const summaryLabels: Record<Exclude<keyof FinancialSummary, "kind">, string> = {
  monthlyIncome: "Monthly income",
  monthlyExpenses: "Monthly expenses",
  monthlySavings: "Monthly savings",
  savingsRate: "Savings rate",
  expenseRatio: "Expense ratio",
  annualIncome: "Annual income projection",
  annualSavings: "Annual savings projection",
};
export function ComputationResults({
  results,
}: {
  results: ComputationResult[];
}) {
  return (
    <section className="panel computation-results">
      <div className="panel-heading">
        <div>
          <h2>Computation results</h2>
          <p>
            Actual local outputs · currency units (CU), using the same unit as
            your inputs.
          </p>
        </div>
      </div>
      {!results.length ? (
        <p className="classification-empty">
          No computations run yet. Choose a task to calculate locally.
        </p>
      ) : (
        <div className="result-grid">
          {results.map((result) => (
            <article className="result-card" key={result.taskId}>
              <h3>{taskRegistry[result.taskId].name}</h3>
              {result.status === "failed" || result.status === "cancelled" ? (
                <p className="error" role="alert">
                  {result.error.message}
                  {result.error.fields &&
                    ` Fields: ${result.error.fields.map((field) => fieldLabels[field]).join(", ")}.`}
                </p>
              ) : result.output?.kind === "summary" ? (
                <dl className="summary-output">
                  {Object.entries(summaryLabels).map(([key, label]) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>
                        <Metric
                          value={
                            (result.output as FinancialSummary)[
                              key as keyof typeof summaryLabels
                            ]
                          }
                        />
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="computed-value">
                  <Metric value={result.output!} />
                </div>
              )}
              {["annualIncome", "annualSavings", "financialSummary"].includes(
                result.taskId,
              ) && (
                <p className="muted">
                  Annual projections assume monthly income and expenses remain
                  constant.
                </p>
              )}
              <ExecutionMetadata result={result} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
