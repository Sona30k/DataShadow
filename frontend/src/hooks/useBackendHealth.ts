import { useConnectivity } from "../features/connectivity/useConnectivity";
/** Shared manager: multiple components do not create independent polling loops. */
export function useBackendHealth() {
  const connectivity = useConnectivity();
  return {
    status: connectivity.backend,
    retry: connectivity.retry,
    connectivity,
  };
}
