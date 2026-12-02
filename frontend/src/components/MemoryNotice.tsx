import { ShieldCheck } from "lucide-react";
export function MemoryNotice() {
  return (
    <div className="memory-notice">
      <ShieldCheck size={22} aria-hidden="true" />
      <div>
        <strong>Your data stays in this browser’s memory.</strong>
        <p>
          Nothing entered here is sent to the backend or saved to storage.
          Refreshing this page clears all entered data.
        </p>
      </div>
      <span className="badge">MEMORY ONLY</span>
    </div>
  );
}
