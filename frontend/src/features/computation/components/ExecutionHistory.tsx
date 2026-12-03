import { remoteTaskRegistry } from "../remoteTaskRegistry";
import type { HistoryEntry } from "../types";
import { taskRegistry } from "../taskRegistry";
export function ExecutionHistory({
  history,
  onClear,
}: {
  history: HistoryEntry[];
  onClear: () => void;
}) {
  const title = history.some((entry) => entry.location === "REMOTE")
    ? "Execution history"
    : "Local execution history";
  return (
    <section className="panel execution-history">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p>
            Last 50 attempts in memory. No input values or financial outputs are
            recorded.
          </p>
        </div>
        <button
          className="button secondary"
          disabled={!history.length}
          onClick={onClear}
        >
          Clear History
        </button>
      </div>
      {!history.length ? (
        <p className="classification-empty">No execution history.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                {[
                  "Task",
                  "Timestamp",
                  "Location",
                  "Method",
                  "Computation duration",
                  "Status",
                  "Request body",
                  "Client request duration",
                ].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => (
                <tr key={entry.id}>
                  <th scope="row">
                    {entry.location === "LOCAL"
                      ? taskRegistry[entry.taskId].name
                      : remoteTaskRegistry[entry.taskId].name}
                  </th>
                  <td>{new Date(entry.timestamp).toLocaleString()}</td>
                  <td>
                    {entry.location === "LOCAL" ? "Browser" : "Backend server"}
                  </td>
                  <td>{entry.method}</td>
                  <td>
                    {entry.durationMs === null
                      ? entry.location === "REMOTE" ? "Not measured" : "Not executed"
                      : `${entry.durationMs.toFixed(3)} ms`}
                  </td>
                  <td>{entry.status}</td>
                  <td>
                    {entry.location === "REMOTE"
                      ? `${entry.requestBytes} bytes`
                      : "—"}
                  </td>
                  <td>
                    {entry.location === "REMOTE"
                      ? `${entry.clientDurationMs.toFixed(3)} ms`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
