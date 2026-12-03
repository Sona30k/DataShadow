import type { RemoteExecution, Statistics } from "../remoteTypes";
function StatisticsView({
  title,
  value,
}: {
  title: string;
  value: Statistics;
}) {
  return (
    <div>
      <h4>{title}</h4>
      <dl className="remote-statistics">
        {(["mean", "median", "q1", "q3"] as const).map((key) => (
          <div key={key}>
            <dt>
              {
                {
                  mean: "Mean",
                  median: "Median",
                  q1: "Lower quartile",
                  q3: "Upper quartile",
                }[key]
              }
            </dt>
            <dd>
              {value[key].toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
              {value.unit === "percent" ? "%" : " CU"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
export function RemoteComputationResults({
  execution,
}: {
  execution: RemoteExecution;
}) {
  const { result } = execution;
  const output = result.output;
  return (
    <section className="remote-result" aria-label="Remote result">
      <h4>Backend result · {result.status}</h4>
      <p>
        <strong>
          Synthetic demonstration data — not population statistics.
        </strong>
      </p>
      {result.status === "unavailable" && (
        <p>At least four synthetic reference records are required.</p>
      )}
      {output?.kind === "rate" && (
        <StatisticsView
          title={
            output.metric === "savings_rate" ? "Savings rate" : "Expense ratio"
          }
          value={output.statistics}
        />
      )}
      {output?.kind === "occupation" && (
        <>
          <StatisticsView title="Savings rate" value={output.savings_rate} />
          <StatisticsView title="Expense ratio" value={output.expense_ratio} />
        </>
      )}
      {output?.kind === "region" && (
        <>
          <StatisticsView
            title="Monthly expenses"
            value={output.monthly_expenses}
          />
          <h4>Mean expense breakdown (CU)</h4>
          <dl className="remote-statistics">
            {Object.entries(output.mean_expense_breakdown_cu).map(
              ([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value.toFixed(2)} CU</dd>
                </div>
              ),
            )}
          </dl>
        </>
      )}
      <p>
        {result.dataset.name} · Version {result.dataset.version} · Sample size:{" "}
        {result.sample_size}
      </p>
      <p className="muted">{result.dataset.provenance}</p>
      <details>
        <summary>Remote execution metadata</summary>
        <dl className="remote-statistics">
          <div>
            <dt>Execution location</dt>
            <dd>Backend server</dd>
          </div>
          <div>
            <dt>Server computation duration</dt>
            <dd>{result.server_duration_ms.toFixed(3)} ms</dd>
          </div>
          <div>
            <dt>Client-observed request duration</dt>
            <dd>{execution.clientDurationMs.toFixed(3)} ms</dd>
          </div>
          <div>
            <dt>Timestamp</dt>
            <dd>{new Date(result.timestamp).toLocaleString()}</dd>
          </div>
          <div>
            <dt>Request body</dt>
            <dd>{execution.requestBytes} bytes</dd>
          </div>
          <div>
            <dt>Response body (decoded UTF-8)</dt>
            <dd>{execution.responseBytes} bytes</dd>
          </div>
        </dl>
        <p>
          Client duration includes network and response processing, not pure
          network latency. Body sizes exclude HTTP headers, transport overhead
          and compression effects.
        </p>
      </details>
    </section>
  );
}
