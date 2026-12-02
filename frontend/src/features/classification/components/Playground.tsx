import { useState } from "react";
import { classifyField } from "../classifier";
import type { ClassificationResult } from "../types";
import { ClassificationBadge } from "./ClassificationBadge";
export function Playground() {
  const [name, setName] = useState("contact_email");
  const [value, setValue] = useState("synthetic@example.com");
  const [result, setResult] = useState<ClassificationResult | null>(null);
  return (
    <section className="panel playground">
      <div className="panel-heading">
        <div>
          <h2>Classification Playground</h2>
          <p>
            Try a synthetic custom field. This stays separate from your profile.
          </p>
        </div>
      </div>
      <form
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          setResult(classifyField(name, value));
        }}
      >
        <div className="form-grid">
          <div className="field">
            <label htmlFor="custom-name">Custom field name</label>
            <input
              id="custom-name"
              value={name}
              maxLength={120}
              required
              onChange={(event) => {
                setName(event.target.value);
                setResult(null);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="custom-value">Custom field value</label>
            <input
              id="custom-value"
              type="password"
              value={value}
              maxLength={1000}
              required
              onChange={(event) => {
                setValue(event.target.value);
                setResult(null);
              }}
            />
          </div>
        </div>
        <div className="playground-actions">
          <button
            className="button primary"
            disabled={!name.trim() || !value.trim()}
          >
            Classify Field
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={() => {
              setName("");
              setValue("");
              setResult(null);
            }}
          >
            Clear playground
          </button>
        </div>
        <p className="muted">
          Default example: contact_email / synthetic@example.com. Values are
          concealed while editing. Playground inputs are discarded when you
          leave this page.
        </p>
        {result && (
          <div className="playground-result" role="status">
            <ClassificationBadge category={result.category} />
            <dl>
              <dt>Masked value</dt>
              <dd>{result.maskedValue}</dd>
              <dt>Detection method</dt>
              <dd>{result.detectionMethod}</dd>
              <dt>Matched rules</dt>
              <dd>{result.matchedRuleIds.join(", ") || "None"}</dd>
              <dt>Explanation</dt>
              <dd>{result.reason}</dd>
            </dl>
          </div>
        )}
      </form>
    </section>
  );
}
