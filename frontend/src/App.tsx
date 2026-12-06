import { HybridPanel } from "./features/hybrid/HybridPanel";
import { PrivacyAudit } from "./features/privacy-audit/PrivacyAudit";
import { auditStore } from "./features/privacy-audit/auditStore";
import { WorkspaceStorageContext } from "./features/local-storage/WorkspaceStorageContext";
import { useWorkspace } from "./features/local-storage/useWorkspace";
import { WorkspaceControls } from "./features/local-storage/WorkspaceControls";
import { useConnectivityLabel } from "./features/connectivity/useConnectivity";
import { OfflineReadiness } from "./features/offline/OfflineReadiness";
import { DeferredTaskPanel } from "./features/offline/DeferredTaskPanel";
import { deferredTasks } from "./features/offline/deferredTaskManager";
import { NetworkActivity } from "./features/network-activity/NetworkActivity";
import { useDecisionHistory } from "./features/decision-engine/decisionHistory";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  Shield,
  LayoutDashboard,
  FileInput,
  Tags,
  Cpu,
  Activity,
  ClipboardCheck,
  LockKeyhole,
  Menu,
  X,
} from "lucide-react";
import { DataInput } from "./pages/DataInput";
import { Overview } from "./pages/Overview";
import { emptyData } from "./features/data-input/model";
import { classifyDataset } from "./features/classification/classifier";
import { DataClassification } from "./pages/DataClassification";
import { useLocalComputations } from "./features/computation/useLocalComputations";
import { ExecutionEngine } from "./pages/ExecutionEngine";
const navigation = [
  { group: "Workspace", name: "Overview", icon: LayoutDashboard },
  { group: "Workspace", name: "Data Input", icon: FileInput },
  { group: "Workspace", name: "Data Classification", icon: Tags },
  { group: "Computation", name: "Execution Engine", icon: Cpu },
  { group: "Computation", name: "Personalized Insights", icon: Cpu },
  { group: "Privacy", name: "Network Activity", icon: Activity },
  { group: "Privacy", name: "Local Workspace", icon: LockKeyhole },
  { group: "Privacy", name: "Deferred Tasks", icon: Activity },
  { group: "Privacy", name: "Privacy Audit", icon: ClipboardCheck },
];
export default function App() {
  const [page, setPage] = useState("Overview");
  const [data, setData] = useState({ ...emptyData });
  const decisions = useDecisionHistory();
  const engine = useLocalComputations(data);
  const results = useMemo(() => classifyDataset(data), [data]);
  const lastClassified = useRef("");
  useEffect(() => {
    const signature = JSON.stringify(data);
    if (signature === lastClassified.current) return;
    lastClassified.current = signature;
    const populated = results.filter((r) => !r.isEmpty);
    if (populated.length)
      auditStore.record("classified", {
        location: "LOCAL",
        fields: populated.map((r) => r.fieldKey),
        categories: populated.map((r) => r.category),
      });
  }, [data, results]);
  const connectivity = useConnectivityLabel();
  useEffect(() => {
    if (connectivity.backend === "available") deferredTasks.recovered();
  }, [connectivity.backend]);
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0);
  const clearWorkspace = () => {
    setData({ ...emptyData });
    engine.clearResults();
    engine.clearHistory();
    decisions.clear();
    deferredTasks.clear();
    setWorkspaceEpoch((v) => v + 1);
  };
  const workspace = useWorkspace(data, setData, clearWorkspace);
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <WorkspaceStorageContext.Provider value={workspace.enabled}>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <aside className="sidebar">
          <a
            className="brand"
            href="#"
            onClick={(event) => {
              event.preventDefault();
              setPage("Overview");
            }}
          >
            <span className="brand-mark">
              <Shield size={23} />
            </span>
            DataShadow<span className="brand-dot">.</span>
          </a>
          <button
            className="mobile-menu icon-button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
          <div
            id="navigation"
            className={`sidebar-content ${menuOpen ? "is-open" : ""}`}
          >
            <nav aria-label="Main navigation">
              {["Workspace", "Computation", "Privacy"].map((group) => (
                <div className="nav-group" key={group}>
                  <span className="nav-label">{group}</span>
                  {navigation
                    .filter((item) => item.group === group)
                    .map(({ name, icon: Icon }) => (
                      <button
                        key={name}
                        aria-current={page === name ? "page" : undefined}
                        className={`nav-item ${page === name ? "active" : ""}`}
                        onClick={() => {
                          setPage(name);
                          setMenuOpen(false);
                        }}
                      >
                        <Icon size={18} />
                        <span>{name}</span>
                      </button>
                    ))}
                </div>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <div className="local-mark">
                <LockKeyhole size={17} />
                Browser-first workspace
              </div>
              <p>
                Built around your privacy.
                <br />
                Your data, under your control.
              </p>
              <div className="version">
                SNH-WD-03 <span>v1.0.0</span>
              </div>
            </div>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <span>Zero-Trust Personal Data Architecture</span>
            <span className="prototype" aria-live="polite">
              {connectivity.label} · Local tasks remain available
            </span>
          </header>
          <main id="main" tabIndex={-1} key={workspaceEpoch}>
            {page === "Overview" ? (
              <>
                <Overview
                  navigate={setPage}
                  openInput={() => setPage("Data Input")}
                  openClassification={() => setPage("Data Classification")}
                  classifiedCount={results.length}
                  executedCount={engine.executedCount}
                  decisionCount={decisions.count}
                  openExecution={() => setPage("Execution Engine")}
                />
                <OfflineReadiness storageMode={workspace.mode} />
              </>
            ) : page === "Data Input" ? (
              <DataInput data={data} setData={setData} />
            ) : page === "Data Classification" ? (
              <DataClassification
                results={results}
                openInput={() => setPage("Data Input")}
              />
            ) : page === "Execution Engine" ? (
              <ExecutionEngine
                data={data}
                engine={engine}
                decisions={decisions}
                openInput={() => setPage("Data Input")}
                openInsights={() => setPage("Personalized Insights")}
              />
            ) : page === "Personalized Insights" ? (
              <HybridPanel profile={{ ...data }} />
            ) : page === "Local Workspace" ? (
              <WorkspaceControls workspace={workspace} />
            ) : page === "Deferred Tasks" ? (
              <DeferredTaskPanel profile={{ ...data }} />
            ) : page === "Network Activity" ? (
              <NetworkActivity />
            ) : (
              <PrivacyAudit storageMode={workspace.mode} />
            )}
            <footer className="page-footer">
              <span>DataShadow · Built for a more private web</span>
              <span>Browser-first · Minimal disclosure</span>
            </footer>
          </main>
        </div>
      </div>
    </WorkspaceStorageContext.Provider>
  );
}
