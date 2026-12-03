import { useMemo, useState } from "react";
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
  Construction,
} from "lucide-react";
import { DataInput } from "./pages/DataInput";
import { Overview } from "./pages/Overview";
import { emptyData } from "./features/data-input/model";
import { classifyDataset } from "./features/classification/classifier";
import { DataClassification } from "./pages/DataClassification";
import { useLocalComputations } from "./features/computation/useLocalComputations";
import { ExecutionEngine } from "./pages/ExecutionEngine";
const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Data Input", icon: FileInput },
  { name: "Data Classification", icon: Tags },
  { name: "Execution Engine", icon: Cpu },
  { name: "Network Activity", icon: Activity },
  { name: "Privacy Audit", icon: ClipboardCheck },
];
export default function App() {
  const [page, setPage] = useState("Overview");
  const [data, setData] = useState({ ...emptyData });
  const engine = useLocalComputations(data);
  const results = useMemo(() => classifyDataset(data), [data]);
  const [menuOpen, setMenuOpen] = useState(false);
  return (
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
          <span className="nav-label">WORKSPACE</span>
          <nav aria-label="Main navigation">
            {navigation.map(({ name, icon: Icon }, index) => (
              <button
                key={name}
                aria-current={page === name ? "page" : undefined}
                className={`nav-item ${page === name ? "active" : ""}`}
                onClick={() => {
                  setPage(name);
                  setMenuOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{name}</span>
                {index > 3 && <span className="soon">Soon</span>}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="local-mark">
              <LockKeyhole size={17} />
              Local-first foundation
            </div>
            <p>
              Built around your privacy.
              <br />
              One intentional step at a time.
            </p>
            <div className="version">
              SNH-WD-03 <span>v0.4.0</span>
            </div>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span>Zero-Trust Personal Data Architecture</span>
          <span className="prototype">Hackathon prototype</span>
        </header>
        <main id="main" tabIndex={-1}>
          {page === "Overview" ? (
            <Overview
              openInput={() => setPage("Data Input")}
              openClassification={() => setPage("Data Classification")}
              classifiedCount={results.length}
              executedCount={engine.executedCount}
              openExecution={() => setPage("Execution Engine")}
            />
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
              openInput={() => setPage("Data Input")}
            />
          ) : (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">UPCOMING PHASE</span>
                  <h1>{page}</h1>
                </div>
              </div>
              <section className="panel coming-soon">
                <Construction size={38} />
                <h2>Thoughtfully planned. Coming next.</h2>
                <p>
                  {page} will be implemented in a future phase. No analysis or
                  processing is performed here yet.
                </p>
                <button
                  className="button secondary"
                  onClick={() => setPage("Overview")}
                >
                  Back to overview
                </button>
              </section>
            </>
          )}
          <footer className="page-footer">
            <span>DataShadow · Built for a more private web</span>
            <span>Phase 4 / Remote computation</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
