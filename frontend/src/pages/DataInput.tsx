import { useState } from "react";
import { FlaskConical, Trash2, Eye, Check, ClipboardCheck } from "lucide-react";
import type { PersonalData } from "../types/personal-data";
import { emptyData, sampleData, fields } from "../features/data-input/model";
import { validateData } from "../utils/validation";
import { MemoryNotice } from "../components/MemoryNotice";
export function DataInput({
  data,
  setData,
}: {
  data: PersonalData;
  setData: (data: PersonalData) => void;
}) {
  const [touched, setTouched] = useState<
    Partial<Record<keyof PersonalData, boolean>>
  >({});
  const [message, setMessage] = useState("");
  const errors = validateData(data);
  const populated = Object.values(data).filter((value) => value.trim()).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR WORKSPACE</span>
          <h1>Data input</h1>
          <p>A small starting point. A more private way forward.</p>
        </div>
        <span className="phase-tag">Phase 4 · Browser-only profile</span>
      </div>
      <MemoryNotice />
      <div className="input-layout">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Personal information</h2>
              <p>Use synthetic data to explore the prototype.</p>
            </div>
            <FlaskConical size={22} />
          </div>
          <div className="form-toolbar">
            <button
              className="button secondary"
              onClick={() => {
                setData({ ...sampleData });
                setTouched({});
                setMessage("Synthetic sample data loaded.");
              }}
            >
              <FlaskConical size={16} />
              Load Sample Data
            </button>
            <button
              className="button subtle"
              onClick={() => {
                setData({ ...emptyData });
                setTouched({});
                setMessage("All entered data cleared.");
              }}
            >
              <Trash2 size={16} />
              Clear Data
            </button>
          </div>
          <form
            autoComplete="off"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setTouched(
                Object.fromEntries(fields.map((field) => [field.key, true])),
              );
              setMessage(
                Object.keys(errors).length
                  ? "Please correct the highlighted fields."
                  : "All fields are valid. Data remains in memory.",
              );
            }}
          >
            {["Personal details", "Financial details"].map((group) => (
              <fieldset key={group}>
                <legend>{group}</legend>
                <div className="form-grid">
                  {fields
                    .filter((field) => field.group === group)
                    .map((field) => (
                      <div
                        className={
                          field.key === "accountReference"
                            ? "field full-width"
                            : "field"
                        }
                        key={field.key}
                      >
                        <label htmlFor={field.key}>{field.label}</label>
                        <input
                          id={field.key}
                          type={field.type}
                          value={data[field.key]}
                          placeholder={field.placeholder}
                          maxLength={120}
                          min={field.type === "number" ? 0 : undefined}
                          max={field.key === "age" ? 120 : undefined}
                          step={
                            field.key === "age"
                              ? 1
                              : field.type === "number"
                                ? "any"
                                : undefined
                          }
                          required
                          aria-invalid={Boolean(
                            touched[field.key] && errors[field.key],
                          )}
                          aria-describedby={
                            touched[field.key] && errors[field.key]
                              ? `${field.key}-error`
                              : undefined
                          }
                          onBlur={() =>
                            setTouched((previous) => ({
                              ...previous,
                              [field.key]: true,
                            }))
                          }
                          onChange={(event) => {
                            setData({
                              ...data,
                              [field.key]: event.target.value,
                            });
                            setMessage("");
                          }}
                        />
                        {touched[field.key] && errors[field.key] && (
                          <span className="error" id={`${field.key}-error`}>
                            {errors[field.key]}
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              </fieldset>
            ))}
            <div className="form-footer">
              <button className="button primary" type="submit">
                <ClipboardCheck size={17} />
                Validate locally
              </button>
              <span>No submission. No server processing.</span>
            </div>
            <p role="status" className="form-message">
              {message}
            </p>
          </form>
        </section>
        <aside className="preview-column">
          <section className="panel preview">
            <div className="panel-heading">
              <div>
                <h2>
                  <Eye size={19} />
                  Local preview
                </h2>
                <p>Updates as you type</p>
              </div>
              <span className="badge">LIVE</span>
            </div>
            <div className="preview-count">
              <span>
                {populated} of {fields.length} fields entered
              </span>
              <span>In memory</span>
            </div>
            <dl>
              {fields.map((field) => (
                <div key={field.key}>
                  <dt>{field.label}</dt>
                  <dd>
                    {data[field.key] || (
                      <span className="empty-value">Not entered</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="quiet-card">
            <ShieldNote />
            <h3>A private starting point</h3>
            <p>
              View browser-side results on Data Classification and run local
              financial tasks in Execution Engine.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
function ShieldNote() {
  return <Check size={20} aria-hidden="true" />;
}
