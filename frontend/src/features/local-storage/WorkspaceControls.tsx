import { useState } from "react";
import type { useWorkspace } from "./useWorkspace";
export function WorkspaceControls({
  workspace,
}: {
  workspace: ReturnType<typeof useWorkspace>;
}) {
  const [passphrase, setPassphrase] = useState("");
  const run = (kind: "save" | "unlock" | "delete") => {
    const value = passphrase;
    setPassphrase("");
    void workspace.action(kind, value);
  };
  return (
    <section className="panel workspace-controls" aria-label="Local Workspace">
      <h1>Local Workspace</h1>
      <h2>Save Encrypted Workspace on This Device</h2>
      <p>
        Current storage mode: <strong>{workspace.mode}</strong>. Saved record:{" "}
        {workspace.saved ? "present" : "none"}.{" "}
        {workspace.unlocked
          ? "Unlocked in memory."
          : "No saved workspace currently unlocked."}
      </p>
      <p>
        Memory-only is the default. Saving requires explicit enablement and a
        passphrase. No profile, passphrase, key or encrypted record is sent to
        the backend.
      </p>
      <label className="approval-control">
        <input
          type="checkbox"
          checked={workspace.enabled}
          disabled={!workspace.supported || workspace.busy}
          onChange={(e) => workspace.setEnabled(e.target.checked)}
        />
        Enable encrypted local workspace
      </label>
      {!workspace.supported && (
        <p role="alert">
          Secure Web Crypto or IndexedDB is unavailable. Use memory-only mode.
        </p>
      )}
      <label>
        Workspace passphrase
        <input
          aria-label="Workspace passphrase"
          type="password"
          autoComplete="off"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          maxLength={1024}
        />
      </label>
      <p>
        Use at least 12 characters. A forgotten passphrase cannot be recovered.
        Saving again replaces the previous snapshot; changes are never saved
        automatically.
      </p>
      <div className="playground-actions">
        <button
          className="button primary"
          disabled={
            !workspace.enabled || workspace.busy || passphrase.length < 12
          }
          onClick={() => run("save")}
        >
          Save workspace
        </button>
        <button
          className="button secondary"
          disabled={
            !workspace.saved || workspace.busy || passphrase.length < 12
          }
          onClick={() => run("unlock")}
        >
          Unlock saved workspace
        </button>
        <button
          className="button secondary"
          onClick={() => {
            setPassphrase("");
            workspace.lock();
          }}
        >
          Lock workspace
        </button>
        <button
          className="button secondary"
          disabled={!workspace.supported || workspace.busy}
          onClick={() => run("delete")}
        >
          Delete saved workspace
        </button>
      </div>
      <p role="status">
        {workspace.busy ? "Processing locally…" : workspace.message}
      </p>
      <p>
        This device only; no synchronization or cloud backup. Refresh clears
        memory and requires unlocking again. Clear Data clears the form, not the
        saved encrypted record. Delete removes the IndexedDB record, without a
        claim of physical erasure. Encryption at rest does not protect an
        unlocked page from malicious scripts or a compromised device.
      </p>
    </section>
  );
}
