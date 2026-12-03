import {
  FileInput,
  Database,
  Laptop,
  Server,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { useBackendHealth } from "../hooks/useBackendHealth";
import { MemoryNotice } from "../components/MemoryNotice";
import { remoteTaskIds } from "../features/computation/remoteTaskRegistry";
import { tasks } from "../features/computation/taskRegistry";
export function Overview({
  openInput,
  openClassification,
  classifiedCount,
  executedCount,
  openExecution,
}: {
  openInput: () => void;
  openClassification: () => void;
  classifiedCount: number;
  executedCount: number;
  openExecution: () => void;
}) {
  const { status, retry } = useBackendHealth();
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR WORKSPACE</span>
          <h1>Overview</h1>
          <p>Less data shared. More control by design.</p>
        </div>
        <span className="phase-tag">Phase 4 · Remote computation</span>
      </div>
      <section className="hero">
        <div>
          <span className="eyebrow">BROWSER-FIRST BY DESIGN</span>
          <h2>
            Your information.
            <br />
            On your side.
          </h2>
          <p>
            Explore the foundation of a personal data architecture that starts
            with keeping your information close.
          </p>
          <button className="button primary" onClick={openInput}>
            Open data input
          </button>
        </div>
        <div
          className="architecture"
          aria-label="Browser-side classification and local computation retain profile data. Explicit restricted task requests access backend reference computations."
        >
          <div className="browser-node">
            <Laptop size={30} />
            <strong>Your browser</strong>
            <span>Form · classification · computation</span>
            <span className="node-tag">Memory only</span>
          </div>
          <div className="health-line">
            <span>Restricted task requests + health</span>
            <div />
          </div>
          <div className="server-node">
            <Server size={26} />
            <strong>Backend</strong>
            <span>Synthetic reference computation</span>
          </div>
        </div>
      </section>
      <MemoryNotice />
      <section className="panel phase-progress">
        <div>
          <h2>Phase 1: Foundation complete</h2>
          <p>Phase 2: Sensitive Data Classification completed</p>
          <p>
            <strong>{classifiedCount} currently classified fields</strong> ·
            Browser-side classification{" "}
            {classifiedCount ? "up to date" : "ready — awaiting profile data"}.
          </p>
        </div>
        <button className="button primary" onClick={openClassification}>
          Open classification
        </button>
      </section>
      <section className="panel phase-progress">
        <div>
          <h2>Phase 3: Local Computation completed</h2>
          <p>
            Phase 4: Remote Computation available · {remoteTaskIds.length}{" "}
            registered remote tasks
          </p>
          <p>
            {tasks.length} registered local tasks · {executedCount} task
            executions this session
          </p>
          <p>
            Completed, unavailable and computation-error runs count; validation
            failures and cancellations do not.
          </p>
        </div>
        <button className="button primary" onClick={openExecution}>
          Open Execution Engine
        </button>
      </section>
      <div className="overview-grid">
        <section className="panel status-card">
          <div className="card-icon">
            <Server size={21} />
          </div>
          <h2>Backend connection</h2>
          <div role="status" className={`connection ${status}`}>
            <span />
            {status === "checking"
              ? "Checking connection"
              : status === "available"
                ? "Backend available"
                : "Backend unavailable"}
          </div>
          <p>
            {status === "unavailable"
              ? "Start the local API and try again. Data input remains fully usable."
              : "A read-only service check. No personal information is included."}
          </p>
          <button
            className="button secondary"
            disabled={status === "checking"}
            onClick={retry}
          >
            <RefreshCw size={15} />
            Check again
          </button>
        </section>
        <section className="panel status-card">
          <div className="card-icon">
            <Database size={21} />
          </div>
          <h2>Storage approach</h2>
          <strong className="card-value">Session memory</strong>
          <p>
            Input lives in React state. No database, browser storage, or
            persistent data records.
          </p>
          <span className="small-label">Cleared on page refresh</span>
        </section>
        <section className="panel status-card">
          <div className="card-icon">
            <ShieldCheck size={21} />
          </div>
          <h2>Current boundaries</h2>
          <strong className="card-value">Local computation available</strong>
          <p>
            Automatic execution decisions, general data minimization, network
            activity, encryption and privacy auditing remain future work.
          </p>
          <span className="small-label">Use synthetic information</span>
        </section>
      </div>
      <section className="panel next-section">
        <div>
          <span className="eyebrow">START EXPLORING</span>
          <h2>Meet your local workspace</h2>
          <p>
            Load a synthetic profile, make edits, and see your information
            update instantly.
          </p>
        </div>
        <button
          className="icon-button"
          aria-label="Open data input workspace"
          onClick={openInput}
        >
          <FileInput />
        </button>
      </section>
    </>
  );
}
