import { useEffect, useSyncExternalStore } from "react";
import { connectivityManager } from "./connectivityManager";
export function useConnectivity() {
  const value = useSyncExternalStore(
    connectivityManager.subscribe,
    connectivityManager.getSnapshot,
  );
  useEffect(() => connectivityManager.start(), []);
  return { ...value, retry: connectivityManager.check };
}
export const connectivityLabels = {
  ONLINE: "Online",
  DEGRADED: "Degraded connection",
  BACKEND_UNAVAILABLE: "Backend unavailable",
  OFFLINE: "Offline",
  CHECKING: "Checking connection",
};
export function useConnectivityLabel() {
  const c = useConnectivity();
  return { ...c, label: connectivityLabels[c.state] };
}
