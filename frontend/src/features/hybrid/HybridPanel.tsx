import { useEffect, useRef, useState } from "react";
import {
  HybridEngine,
  workflows,
  requiredSource,
  type HybridId,
  type HybridPlan,
  type HybridResult,
  type HybridStage,
} from "./hybridEngine";
import { approvalBinding } from "../transmission-guard/transmissionGuard";
import { useConnectivity } from "../connectivity/useConnectivity";
import { ComputationResults } from "../computation/components/ComputationResults";
import { deferredTasks, mayDefer } from "../offline/deferredTaskManager";
export function HybridPanel({
  profile,
  fixedWorkflow,
  deferredId,
}: {
  profile: Record<string, unknown>;
  fixedWorkflow?: HybridId;
  deferredId?: string;
}) {
  const [selected, setSelected] = useState<HybridId>("personal_income"),
    id = fixedWorkflow ?? selected;
  const [prepared, setPrepared] = useState<HybridPlan>(),
    [result, setResult] = useState<HybridResult>(),
    [approval, setApproval] = useState<string | null>(null),
    [stage, setStage] = useState<HybridStage>("Ready"),
    [notice, setNotice] = useState("");
  const connectivity = useConnectivity(),
    engine = useRef<HybridEngine | null>(null),
    pending = useRef<AbortController | null>(null),
    generation = useRef(0);
  const current = useRef({
    profile,
    revision: prepared?.revision ?? "",
    approval,
    connectivity,
  });
  current.current = {
    profile,
    revision: prepared?.revision ?? "",
    approval,
    connectivity,
  };
  const source = JSON.stringify(requiredSource(id, profile));
  const reset = () => {
    generation.current++;
    pending.current?.abort();
    pending.current = null;
    setPrepared(undefined);
    setResult(undefined);
    setApproval(null);
    setStage("Ready");
    setNotice("");
    if (deferredId) deferredTasks.interrupted(deferredId);
  };
  useEffect(() => {
    engine.current = new HybridEngine();
    return () => {
      generation.current++;
      pending.current?.abort();
      engine.current?.dispose();
      if (deferredId) deferredTasks.interrupted(deferredId);
    };
  }, [deferredId]);
  // A source change invalidates even an identical derived band; only identifiers enter logs.
  useEffect(() => {
    reset(); /* source is the private dependency key, never persisted */
  }, [id, source]);
  useEffect(() => {
    if (
      connectivity.state === "OFFLINE" ||
      connectivity.state === "BACKEND_UNAVAILABLE"
    )
      setApproval(null);
  }, [connectivity.state]);
  const prepare = async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const version = ++generation.current;
    setApproval(null);
    setResult(undefined);
    setNotice("");
    try {
      const plan = await engine.current!.prepare(
        id,
        profile,
        controller.signal,
        (s) => {
          if (version === generation.current) setStage(s);
        },
      );
      if (version !== generation.current) return;
      setPrepared(plan);
      setStage(plan.stage);
    } catch {
      if (version === generation.current) setStage("Failed");
    } finally {
      if (version === generation.current) pending.current = null;
    }
  };
  const execute = async () => {
    if (!prepared || pending.current) return;
    if (deferredId && !deferredTasks.begin(deferredId)) return;
    const controller = new AbortController();
    pending.current = controller;
    const version = ++generation.current;
    setResult(undefined);
    const execution = await engine.current!.execute(
      prepared,
      () => current.current,
      controller.signal,
      (s) => {
        if (version === generation.current) setStage(s);
      },
    );
    if (version !== generation.current) return;
    pending.current = null;
    setResult(execution);
    setStage(execution.stage);
    if (deferredId) {
      if (execution.remote) deferredTasks.finish(deferredId, execution.remote);
      else deferredTasks.interrupted(deferredId);
    }
  };
  const busy =
    stage === "Running local computation" ||
    stage === "Running remote computation" ||
    stage === "Reconstructing result";
  const remote = result?.remote?.remote?.result;
  return (
    <section className="insights">
      <div className="page-heading">
        <div>
          <span className="eyebrow">LOCAL + REFERENCE → PERSONALIZED</span>
          <h1>Personalized Insights</h1>
          <p>
            Calculate privately, retrieve a minimal reference, compare in your
            browser.
          </p>
        </div>
      </div>
      <section className="panel content-card hybrid-config">
        <div className="card-content">
        <h2>Configure your comparison</h2>
        <p className="supporting-text">
          Choose a synthetic reference benchmark to compare with your local
          financial summary.
        </p>
        <label className="form-group">
          Comparison workflow
          <select
            aria-label="Comparison workflow"
            value={id}
            disabled={!!fixedWorkflow}
            onChange={(e) => setSelected(e.target.value as HybridId)}
          >
            {Object.entries(workflows).map(([key, w]) => (
              <option key={key} value={key}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <p className="supporting-text">
          Calculate your financial summary locally, retrieve an approved
          income-band benchmark, and reconstruct your personalized comparison
          in the browser.
        </p>
        <div className="workflow-steps" aria-label="Comparison workflow">
          <span>Local computation</span><span>Minimized request</span><span>Remote benchmark</span><span>Personalized result</span>
        </div>
        <div className="action-group">
          <button
            className="button primary"
            disabled={busy}
            onClick={() => void prepare()}
          >
            Prepare comparison
          </button>
          <button className="button secondary" onClick={reset}>
            Clear comparison
          </button>
          {busy && (
            <button
              className="button secondary"
              onClick={() => {
                pending.current?.abort();
              }}
            >
              Cancel comparison
            </button>
          )}
        </div>
        <p role="status" className="workflow-status">
          {stage}
        </p>
        {notice && <p role="status">{notice}</p>}{" "}
        <p className="supporting-text">
          Personalized results are sensitive and remain in memory. Synthetic
          reference data is demonstration data, not financial advice.
        </p>
        </div>
      </section>
      {prepared && <ComputationResults results={[prepared.local]} />}
      {prepared?.stage === "Blocked" && (
        <p role="alert">
          Enter valid required fields in Data Input, then prepare again.
        </p>
      )}
      {prepared?.plan && (
        <section className="panel">
          <h2>Exact outgoing request</h2>
          <pre className="request-body" data-testid="hybrid-preview">
            {prepared.plan.body}
          </pre>
          <p>
            {prepared.plan.bytes} UTF-8 bytes · policy {prepared.plan.version}.
            Exact income, age, expenses and local results are excluded.
          </p>
          {prepared.plan.lineage.length > 0 && (
            <label className="approval-control">
              <input
                type="checkbox"
                aria-label="Approve comparison payload"
                checked={
                  approval ===
                  approvalBinding(prepared.plan.body, prepared.revision)
                }
                disabled={busy}
                onChange={(e) => {
                  setApproval(
                    e.target.checked
                      ? approvalBinding(prepared.plan!.body, prepared.revision)
                      : null,
                  );
                  setResult(undefined);
                }}
              />
              Approve this exact payload and current source revision
            </label>
          )}
          <button
            className="button primary"
            disabled={busy || stage === "Cancelled" || stage === "Completed"}
            onClick={() => void execute()}
          >
            Run personalized comparison
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => void prepare()}
          >
            Retry with fresh review
          </button>
        </section>
      )}
      {result?.message && (
        <p className="panel" role="alert">
          {result.message}
        </p>
      )}
      {!deferredId &&
        result?.snapshot &&
        result.remote &&
        mayDefer(result.snapshot, result.remote) && (
          <button
            className="button secondary"
            onClick={() => {
              deferredTasks.defer(result.snapshot!, result.remote!, id);
              setNotice(
                "Remote step deferred. Open Deferred Tasks to review the complete comparison after recovery.",
              );
            }}
          >
            Defer comparison remote step
          </button>
        )}
      {remote && (
        <section className="panel">
          <h2>Reference provenance</h2>
          <p>
            {remote.dataset.name} · synthetic · version {remote.dataset.version}{" "}
            · {remote.sample_size} records.
          </p>
          <p>
            Server duration: {remote.server_duration_ms.toFixed(2)} ms. Local
            method: {prepared?.local.metadata.method}. Reconstruction: this
            browser.
          </p>
        </section>
      )}
      {result?.comparisons && (
        <section className="panel" aria-label="Personalized comparison">
          <h2>Your comparison</h2>
          <div className="comparison-grid">
            {result.comparisons.map((c) => {
              const min = Math.min(0, c.local, c.mean, c.median),
                max = Math.max(1, c.local, c.mean, c.median);
              return (
                <article className="comparison-card" key={c.metric}>
                  <h3>{c.metric}</h3>
                  <strong className="comparison-value">
                    {c.local.toFixed(2)}%
                  </strong>
                  <p>
                    {c.relation === "equal to"
                      ? "Equal to"
                      : `${Math.abs(c.difference).toFixed(2)} percentage points ${c.relation}`}{" "}
                    the reference mean.
                  </p>
                  <dl>
                    <div>
                      <dt>Reference mean</dt>
                      <dd>{c.mean.toFixed(2)}%</dd>
                    </div>
                    <div>
                      <dt>Reference median</dt>
                      <dd>{c.median.toFixed(2)}%</dd>
                    </div>
                  </dl>
                  <div
                    className="comparison-chart"
                    role="img"
                    aria-label={`${c.metric}: yours ${c.local.toFixed(2)} percent, reference mean ${c.mean.toFixed(2)} percent, median ${c.median.toFixed(2)} percent. Scale ${min.toFixed(2)} to ${max.toFixed(2)} percent.`}
                  >
                    {[
                      ["Yours", c.local],
                      ["Mean", c.mean],
                      ["Median", c.median],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <span>{label}</span>
                        <div className="chart-track">
                          <i
                            style={{
                              left: `${((Math.min(0, Number(value)) - min) / (max - min)) * 100}%`,
                              width: `${(Math.abs(Number(value)) / (max - min)) * 100}%`,
                            }}
                          />
                        </div>
                        <span>{Number(value).toFixed(2)}%</span>
                      </div>
                    ))}
                  </div>
                  <p className="muted">
                    Scale {min.toFixed(2)}% to {max.toFixed(2)}%; zero is the
                    origin.
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </section>
  );
}
