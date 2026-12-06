import { useEffect, useRef, useState } from "react";
import type { PersonalData } from "../../types/personal-data";
import { encryptWorkspace, decryptWorkspace } from "./encryption";
import { encryptedWorkspaceStore as store } from "./encryptedWorkspaceStore";
export function useWorkspace(
  data: PersonalData,
  replace: (data: PersonalData) => void,
  clear: () => void,
) {
  const [enabled, setEnabled] = useState(false),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [unlocked, setUnlocked] = useState(false);
  const epoch = useRef(0),
    pending = useRef(false);
  const supported =
    !!globalThis.crypto?.subtle && typeof indexedDB !== "undefined";
  useEffect(() => {
    let active = true;
    if (supported)
      store
        .read()
        .then((value) => {
          if (active) setSaved(!!value);
        })
        .catch(() => {
          if (active)
            setMessage(
              "Local storage is unavailable or unsupported. Memory-only mode remains available.",
            );
        });
    return () => {
      active = false;
      epoch.current++;
    };
  }, [supported]);
  const action = async (
    kind: "save" | "unlock" | "delete",
    passphrase = "",
  ) => {
    if (pending.current || !supported) return;
    if (kind === "save" && !enabled) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    const version = ++epoch.current;
    try {
      if (kind === "save") {
        const record = await encryptWorkspace(data, passphrase);
        if (version !== epoch.current) return;
        await store.save(record);
        if (version !== epoch.current) return;
        setSaved(true);
        setUnlocked(true);
        setMessage("Encrypted workspace saved on this device.");
      }
      if (kind === "unlock") {
        const record = await store.read();
        if (!record) throw Error("No saved workspace.");
        const profile = await decryptWorkspace(record, passphrase);
        if (version !== epoch.current) return;
        clear();
        replace(profile);
        setEnabled(true);
        setUnlocked(true);
        setMessage("Workspace unlocked into memory.");
      }
      if (kind === "delete") {
        await store.delete();
        if (version !== epoch.current) return;
        setSaved(false);
        setEnabled(false);
        setMessage(
          "Saved encrypted record deleted. Current memory data is unchanged.",
        );
      }
    } catch {
      if (version === epoch.current)
        setMessage(
          kind === "unlock"
            ? "Unable to unlock workspace. Check your passphrase and saved record."
            : "Workspace operation failed. Memory-only mode remains available.",
        );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const lock = () => {
    epoch.current++;
    clear();
    setUnlocked(false);
    setMessage(
      "Workspace locked. Decrypted state, results, approvals and deferred tasks cleared.",
    );
  };
  return {
    enabled,
    setEnabled,
    saved,
    busy,
    message,
    supported,
    unlocked,
    action,
    lock,
    mode: enabled ? "Optional encrypted local workspace" : "Memory-only",
  };
}
