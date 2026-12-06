import { useState } from "react";
import {
  auditStore,
  sanitizedReport,
  useAudit,
  type AuditGroup,
} from "./auditStore";
import { useDeferredTasks } from "../offline/deferredTaskManager";
import { useOfflineStatus } from "../offline/serviceWorkerRegistration";
export function PrivacyBoundaries() {
  return (
    <section className="panel" id="privacy-boundaries">
      <h2>Privacy boundaries</h2>
      <ul className="boundary-list">
        <li>
          Sensitive information is processed locally wherever supported. Remote
          requests use registered, task-specific minimized representations.
        </li>
        <li>
          Derived categories can still reveal personal information. The
          Transmission Guard controls application-mediated API calls, not every
          browser request.
        </li>
        <li>
          Encrypted local persistence is optional. Offline reload requires a
          successful initial application cache installation; storage can be
          evicted.
        </li>
        <li>
          Reference benchmarks use synthetic demonstration data. Comparisons are
          not financial advice.
        </li>
        <li>
          This architecture does not guarantee anonymity or protect against
          malicious scripts, extensions or compromised devices.
        </li>
      </ul>
    </section>
  );
}
export function PrivacyAudit({ storageMode }: { storageMode: string }) {
  const audit = useAudit(),
    deferred = useDeferredTasks(),
    offline = useOfflineStatus();
  const [filter, setFilter] = useState<AuditGroup | "all">("all");
  const counters = [
    ["Local computations completed", audit.local],
    ["Remote computations initiated", audit.remoteInitiated],
    ["Remote computations completed", audit.remoteCompleted],
    ["Hybrid workflows completed", audit.hybrid],
    ["Blocked transmission attempts", audit.blocked],
    ["Approved remote transmissions", audit.approved],
    ["Computation body bytes", audit.bytes],
    ["Fields excluded across generated plans", audit.excluded],
    ["Fields transformed across generated plans", audit.transformed],
    [
      "Active deferred tasks",
      deferred.filter((e) => !["CANCELLED", "COMPLETED"].includes(e.status))
        .length,
    ],
  ];
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(sanitizedReport(), null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "datashadow-sanitized-audit.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            VISIBLE DECISIONS. LIMITED DISCLOSURE.
          </span>
          <h1>Privacy Audit</h1>
          <p>
            Actual application events, held in this session. No personal values
            or request bodies.
          </p>
        </div>
      </div>
      <div className="audit-metrics">
        {counters.map(([label, value]) => (
          <article className="panel" key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </article>
        ))}
      </div>
      <section className="panel">
        <h2>Session scope</h2>
        <p>
          Storage: {storageMode}. Offline cache:{" "}
          {offline.ready
            ? "Ready for offline refresh"
            : "Not yet ready for offline refresh"}
          .
        </p>
        <p>
          Counters start at reload or Clear Audit; the latest 300 events appear
          below. Plan field counts are cumulative occurrences, not unique fields
          or proof of delivery. Approved transmissions count category consent
          verified at dispatch; parameter-free requests need no category
          consent. Bytes measure computation bodies handed to fetch, excluding
          headers. Logical events are not network requests. Playground
          validations are isolated and do not count as attempted API
          transmissions.
        </p>
        <div className="execution-toolbar">
          <label>
            Audit filter
            <select
              aria-label="Audit filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value as AuditGroup | "all")}
            >
              {[
                ["all", "All events"],
                ["local", "Local execution"],
                ["remote", "Remote execution"],
                ["hybrid", "Hybrid execution"],
                ["blocked", "Blocked attempts"],
                ["transformations", "Transformations"],
                ["connectivity", "Connectivity events"],
                ["classification", "Classification"],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="button secondary" onClick={auditStore.clear}>
            Clear Audit
          </button>
          <button className="button secondary" onClick={download}>
            Download Sanitized Audit Report
          </button>
        </div>
        <div className="audit-timeline">
          {audit.events
            .filter((e) => filter === "all" || e.group === filter)
            .map((e) => (
              <details key={e.id}>
                <summary>
                  <span>{e.label}</span>
                  <time dateTime={e.timestamp}>
                    {new Date(e.timestamp).toLocaleTimeString()}
                  </time>
                </summary>
                <dl>
                  {[
                    ["Task", e.taskId],
                    ["Location", e.location],
                    ["Fields", e.fields?.join(", ")],
                    ["Sensitivity", e.categories?.join(", ")],
                    ["Transformation", e.transformation],
                    ["Guard", e.guard],
                    ["Policy", e.policy],
                    ["Dataset version", e.datasetVersion],
                    [
                      "Measured duration",
                      e.durationMs === undefined
                        ? undefined
                        : `${e.durationMs.toFixed(2)} ms`,
                    ],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                </dl>
                <p>Reason: {e.label}. This event contains metadata only.</p>
              </details>
            ))}
        </div>
        {!audit.events.some((e) => filter === "all" || e.group === filter) && (
          <p>
            No matching events yet. Classify data or run a computation to see
            actual activity.
          </p>
        )}
      </section>
      <PrivacyBoundaries />
    </>
  );
}
