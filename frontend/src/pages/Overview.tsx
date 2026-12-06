import {
  ArrowUpRight,
  ShieldCheck,
  Cpu,
  Tags,
  SlidersHorizontal,
  ChartNoAxesCombined,
  WifiOff,
  ClipboardCheck,
} from "lucide-react";
import { useActivity } from "../features/network-activity/activityStore";
import { useBackendHealth } from "../hooks/useBackendHealth";
import { tasks } from "../features/computation/taskRegistry";
import { remoteTaskIds } from "../features/computation/remoteTaskRegistry";
import { workflows } from "../features/hybrid/hybridEngine";
export function Overview({
  openInput,
  openClassification,
  classifiedCount,
  executedCount,
  decisionCount,
  openExecution,
  navigate,
}: {
  openInput: () => void;
  openClassification: () => void;
  classifiedCount: number;
  executedCount: number;
  decisionCount: number;
  openExecution: () => void;
  navigate: (page: string) => void;
}) {
  const activity = useActivity(),
    health = useBackendHealth();
  const cards = [
    {
      name: "Sensitive Data Classification",
      text: "Inspect field sensitivity and masked values without sending your profile.",
      icon: Tags,
      action: openClassification,
    },
    {
      name: "Privacy-Aware Execution",
      text: "Choose a task. Local capabilities and registered server resources determine its route.",
      icon: Cpu,
      action: openExecution,
    },
    {
      name: "Data Minimization",
      text: "Review the exact outgoing representation before it reaches the guard.",
      icon: SlidersHorizontal,
      action: openExecution,
    },
    {
      name: "Personalized Insights",
      text: "Compare local calculations with synthetic reference statistics.",
      icon: ChartNoAxesCombined,
      action: () => navigate("Personalized Insights"),
    },
    {
      name: "Offline Workspace",
      text: "Keep local tools available and optionally save an encrypted workspace.",
      icon: WifiOff,
      action: () => navigate("Local Workspace"),
    },
    {
      name: "Privacy Audit",
      text: "Inspect sanitized decisions, transmission counts and measured activity.",
      icon: ClipboardCheck,
      action: () => navigate("Privacy Audit"),
    },
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR PRIVATE WORKSPACE</span>
          <h1>Overview</h1>
        </div>
        <ShieldCheck size={28} />
      </div>
      <section className="hero product-hero">
        <div>
          <span className="eyebrow">DATASHADOW</span>
          <h2>
            Your information.
            <br />
            On your side.
          </h2>
          <p>
            A browser-first workspace that processes sensitive information
            locally and shares only what is necessary.
          </p>
          <div className="execution-toolbar">
            <button className="button primary" onClick={openInput}>
              Open data input
            </button>
            <a className="button secondary" href="#privacy-architecture">
              Explore privacy architecture
            </a>
          </div>
        </div>
        <div className="hero-note">
          <ShieldCheck size={42} />
          <strong>
            Private by location.
            <br />
            Intentional by request.
          </strong>
          <p>
            Your profile stays here. Remote benchmarks receive only registered
            task parameters.
          </p>
        </div>
      </section>
      <section className="workspace-summary" aria-label="Workspace summary">
        {[
          ["Classified fields", classifiedCount],
          ["Local computations", tasks.length],
          ["Remote computations", remoteTaskIds.length],
          ["Personalized workflows", Object.keys(workflows).length],
          ["Blocked attempts", activity.blocked],
        ].map(([name, value]) => (
          <div key={name}>
            <strong>{value}</strong>
            <span>{name}</span>
          </div>
        ))}
        <div>
          <strong className="summary-connectivity" role="status">
            {health.status === "available"
              ? "Backend available"
              : health.status === "checking"
                ? "Checking connection"
                : "Backend unavailable"}
          </strong>
          <span>Measured backend availability</span>
        </div>
      </section>
      <p className="muted">{executedCount} task executions this session in manual local mode · {decisionCount} decisions this session in the automatic engine. Completed local and remote totals appear in Privacy Audit.</p>
      <div className="capability-grid">
        {cards.map(({ name, text, icon: Icon, action }) => (
          <button
            className="panel capability-card"
            key={name}
            onClick={action}
            aria-label={`Explore ${name}`}
          >
            <Icon size={24} />
            <h2>{name}</h2>
            <p>{text}</p>
            <ArrowUpRight size={19} />
          </button>
        ))}
      </div>
      <section className="panel architecture-map" id="privacy-architecture">
        <h2>Privacy architecture</h2>
        <div className="boundary browser-boundary">
          <h3>Private browser environment</h3>
          <p className="architecture-flow">
            User data → Sensitive Data Classifier → Automatic Decision Engine
          </p>
          <div className="architecture-paths">
            <div>
              <strong>Local path</strong>
              <p>Local Computation → Browser-Side Result</p>
            </div>
            <div>
              <strong>Remote preparation</strong>
              <p>
                Data Minimization → Explicit Approval where required →
                Transmission Guard
              </p>
            </div>
          </div>
        </div>
        <div className="boundary server-boundary">
          <h3>Server boundary · minimized requests only</h3>
          <p>
            FastAPI → Server-Owned Synthetic Reference Dataset → validated
            reference statistics
          </p>
        </div>
        <div className="boundary browser-boundary">
          <h3>Back in your browser</h3>
          <p>Browser-Side Result Reconstruction → Personalized Insights</p>
        </div>
        <p className="muted">
          Supporting modules: Connectivity Manager · Offline Cache · Optional
          Encrypted Local Workspace · Privacy Audit
        </p>
      </section>
    </>
  );
}
