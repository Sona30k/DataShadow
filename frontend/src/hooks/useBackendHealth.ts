import { useCallback, useEffect, useState } from "react";
import { getHealth } from "../services/api";
export function useBackendHealth() {
  const [status, setStatus] = useState<
    "checking" | "available" | "unavailable"
  >("checking");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 4000);
    setStatus("checking");
    getHealth(controller.signal)
      .then(() => {
        if (active) setStatus("available");
      })
      .catch(() => {
        if (active) setStatus("unavailable");
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { status, retry };
}
