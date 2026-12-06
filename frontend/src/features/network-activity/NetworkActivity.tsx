import { useSessionEvents, sessionEvents } from "../connectivity/events";
import { useState } from "react";
import { activityStore, useActivity } from "./activityStore";
export function NetworkActivity() {
  const activity = useActivity();
  const events = useSessionEvents();
  const [filter, setFilter] = useState("all");
  return (
    <div className="network-activity">
      <div className="page-heading">
        <div>
          <span className="eyebrow">APPLICATION API TRAFFIC</span>
          <h1>Network Activity</h1>
          <p>
            Controlled API requests and rejected attempts, held in browser
            memory.
          </p>
        </div>
      </div>
      <section className="panel">
        <h2>Session counters · since last clear</h2>
        <p>
          {activity.initiated} requests initiated · {activity.completed}{" "}
          completed · {activity.failed} failed · {activity.blocked} blocked
          attempts
        </p>
        <p>
          {activity.computationBytes} computation request-body bytes handed to
          fetch. Delivery is not guaranteed; cancellations and failures can
          occur after dispatch. These are not total network bandwidth
          measurements.
        </p>
        <p>
          Last 100 events. No request or response bodies, category values,
          profile values, application assets or browser-wide traffic are
          recorded. Cancelled requests are separate from failures.
        </p>
        <label>
          Filter
          <select
            aria-label="Activity filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {[
              "all",
              "health",
              "catalog",
              "execute",
              "blocked",
              "failed",
              "cancelled",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button className="button secondary" onClick={activityStore.clear}>
          Clear Activity
        </button>
      </section>
      <section className="panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Request / task",
                  "Method / time",
                  "Classification / guard",
                  "Status / HTTP",
                  "Body bytes sent / received",
                  "Duration",
                  "Reason",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activity.entries
                .filter(
                  (e) =>
                    filter === "all" ||
                    e.endpoint === filter ||
                    e.status === filter,
                )
                .map((e) => (
                  <tr key={e.id}>
                    <td>
                      {e.endpoint} {e.taskId}
                      <br />
                      {e.id}
                    </td>
                    <td>
                      {e.method}
                      <br />
                      {new Date(e.timestamp).toLocaleTimeString()}
                    </td>
                    <td>
                      {e.classification} / {e.guard}
                    </td>
                    <td>
                      {e.status} / {e.httpStatus ?? "—"}
                    </td>
                    <td>
                      {e.requestBytes} / {e.responseBytes ?? "not measured"}
                    </td>
                    <td>{e.durationMs.toFixed(2)} ms</td>
                    <td>{e.reason ?? "—"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!activity.entries.length && <p>No activity since last clear.</p>}
      </section>
      <section className="panel">
        <h2>Connectivity and deferred-task events</h2>
        <p>
          These are session events, not network requests. Cache hits and
          deferred tasks do not increase API counters.
        </p>
        <button className="button secondary" onClick={sessionEvents.clear}>
          Clear connectivity events
        </button>
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              {event.kind} · {new Date(event.timestamp).toLocaleTimeString()}{" "}
              {event.taskId ?? ""}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
