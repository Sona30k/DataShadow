import { useActivity } from "../features/network-activity/activityStore";
import { transformationRegistry } from "../features/data-minimization/transformationRegistry";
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
  decisionCount,
  openExecution,
}: {
  openInput: () => void;
  openClassification: () => void;
  classifiedCount: number;
  executedCount: number;
  decisionCount: number;
  openExecution: () => void;
}) {
  const activity = useActivity();
  const { status, retry } = useBackendHealth();
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR WORKSPACE</span>
          <h1>Overview</h1>
          <p>Less data shared. More control by design.</p>
        </div>
        <span className="phase-tag">Phase 7 · Offline connectivity</span>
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
            <span>
              Classifier → Automatic Decision Engine → Local Computation or Data
              Minimization
            </span>
            <span className="node-tag">
              Connectivity manager · Public application cache · Optional
              encrypted storage
            </span>
          </div>
          <div className="health-line">
            <span>Data Minimization → Transmission Guard → Backend</span>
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
      <section className="panel offline-readiness">
        <h2>Phase 7: Offline and Restricted Connectivity available</h2>
        <p>
          Public application caching, optional encrypted workspace and reviewed
          deferred tasks. Readiness is measured below.
        </p>
      </section>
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
            Phase 5: Automatic Execution Decisions completed · {decisionCount}{" "}
            decisions this session
          </p>
          <p>
            Phase 4: Remote Computation completed · {remoteTaskIds.length}{" "}
            registered remote tasks
          </p>
          <p>
            {tasks.length} registered local tasks · {executedCount} task
            executions this session
          </p>
          <p>
            Manual local runs only; automatic runs appear in decision history.
            Completed, unavailable and computation-error runs count; validation
            failures and cancellations do not.
          </p>
        </div>
        <button className="button primary" onClick={openExecution}>
          Open Execution Engine
        </button>
      </section>
      <section className="panel">
        <h2>Phase 6: Data Minimization completed</h2>
        <p>
          {Object.keys(transformationRegistry).length} registered
          transformations · {activity.initiated} session API requests ·{" "}
          {activity.blocked} blocked transmission attempts
        </p>
        <p>
          Derived categories remain personal or sensitive. Only reviewed,
          approved task-specific requests pass the Transmission Guard.
        </p>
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
            Input defaults to React memory. Local Workspace offers explicitly
            enabled encrypted device storage.
          </p>
          <span className="small-label">Cleared on page refresh</span>
        </section>
        <section className="panel status-card">
          <div className="card-icon">
            <ShieldCheck size={21} />
          </div>
          <h2>Current boundaries</h2>
          <strong className="card-value">
            Privacy-aware routing available
          </strong>
          <p>
            Personalized result reconstruction and comprehensive privacy
            auditing remain future work.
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
