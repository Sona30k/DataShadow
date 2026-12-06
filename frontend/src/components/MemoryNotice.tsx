import { useContext } from "react";
import { WorkspaceStorageContext } from "../features/local-storage/WorkspaceStorageContext";
import { ShieldCheck } from "lucide-react";
export function MemoryNotice() {
  const encrypted = useContext(WorkspaceStorageContext);
  return (
    <div className="memory-notice">
      <ShieldCheck size={22} aria-hidden="true" />
      <div>
        <strong>Your personal profile stays in this browser’s memory.</strong>
        <p>
          Personal profile inputs are not sent to the backend. Refresh clears
          memory. Optional encrypted saving is available in Local Workspace only
          when explicitly enabled; Clear Data does not delete that saved record.
        </p>
      </div>
      <span className="badge">
        {encrypted ? "ENCRYPTED SAVING ENABLED" : "MEMORY ONLY"}
      </span>
    </div>
  );
}
