import { useState } from "react";
import { ShieldCheck, Tags } from "lucide-react";
import { categories } from "../features/classification/types";
import type {
  Category,
  ClassificationResult,
} from "../features/classification/types";
import { generateClassificationSummary } from "../features/classification/summary";
import { ClassificationBadge } from "../features/classification/components/ClassificationBadge";
import { Playground } from "../features/classification/components/Playground";
export function DataClassification({
  results,
  openInput,
}: {
  results: ClassificationResult[];
  openInput: () => void;
}) {
  const [filter, setFilter] = useState<Category | "ALL">("ALL");
  const summary = generateClassificationSummary(results);
  const filtered = results.filter(
    (result) => filter === "ALL" || result.category === filter,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">UNDERSTAND YOUR DATA</span>
          <h1>Data Classification</h1>
          <p>Sensitive-data detection, entirely inside your browser.</p>
        </div>
        <span className="phase-tag">Phase 2 · Local processing</span>
      </div>
      <div className="memory-notice">
        <ShieldCheck size={23} />
        <div>
          <strong>Classified here. Never sent for analysis.</strong>
          <p>
            Rules run locally, even without the backend. Masking is a display
            transformation, not encryption or anonymization. Classification does
            not enforce network restrictions or provide complete security.
          </p>
        </div>
      </div>
      <div
        className="classification-summary"
        aria-label="Classification summary"
      >
        <section className="panel summary-item">
          <span>Populated fields analyzed</span>
          <strong data-testid="classified-total">{summary.total}</strong>
        </section>
        {categories.map((category) => (
          <section className="panel summary-item" key={category}>
            <ClassificationBadge category={category} />
            <strong>{summary.counts[category]}</strong>
          </section>
        ))}
      </div>
      <section className="panel distribution">
        <div className="panel-heading">
          <div>
            <h2>Sensitivity distribution</h2>
            <p>
              Calculated from your populated profile fields. Playground results
              are separate.
            </p>
          </div>
        </div>
        <div className="distribution-bars">
          {categories.map((category) => (
            <div className="distribution-row" key={category}>
              <span>{category.replace("_", " ")}</span>
              <meter
                min={0}
                max={Math.max(summary.total, 1)}
                value={summary.counts[category]}
                aria-label={`${category.replace("_", " ")} field count`}
              />
              <span>
                {summary.counts[category]} / {summary.total}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="panel classification-results">
        <div className="panel-heading">
          <div>
            <h2>
              <Tags size={19} />
              Classification results
            </h2>
            <p>
              Application-specific policy · inspect the evidence behind each
              result.
            </p>
          </div>
          <button className="button secondary" onClick={openInput}>
            Edit profile data
          </button>
        </div>
        <div
          className="classification-filters"
          role="group"
          aria-label="Filter classification category"
        >
          {(["ALL", ...categories] as const).map((category) => (
            <button
              key={category}
              className={`button ${filter === category ? "primary" : "secondary"}`}
              aria-pressed={filter === category}
              onClick={() => setFilter(category)}
            >
              {category === "ALL" ? "All fields" : category.replace("_", " ")}
            </button>
          ))}
        </div>
        {!results.length ? (
          <div className="classification-empty">
            <h3>No profile data to classify yet</h3>
            <p>
              Enter data or load a synthetic profile on Data Input. Empty fields
              are excluded.
            </p>
            <button className="button primary" onClick={openInput}>
              Go to Data Input
            </button>
          </div>
        ) : !filtered.length ? (
          <p className="classification-empty" role="status">
            No populated fields match this category.
          </p>
        ) : (
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable classification results"
          >
            <table>
              <caption className="sr-only">
                Classified profile fields with masked values and rule
                explanations
              </caption>
              <thead>
                <tr>
                  {[
                    "Field name",
                    "Masked value",
                    "Sensitivity category",
                    "Detection method",
                    "Classification reason",
                  ].map((title) => (
                    <th key={title} scope="col">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((result) => (
                  <tr key={result.fieldKey}>
                    <th scope="row">{result.fieldLabel}</th>
                    <td>{result.maskedValue}</td>
                    <td>
                      <ClassificationBadge category={result.category} />
                    </td>
                    <td>{result.detectionMethod}</td>
                    <td>
                      <details>
                        <summary>Why this classification?</summary>
                        <p>{result.reason}</p>
                        <p className="rule-list">
                          Matched rules:{" "}
                          {result.matchedRuleIds.join(", ") || "None"}
                        </p>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Playground />
    </>
  );
}
