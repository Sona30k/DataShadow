import { useConnectivityLabel } from "../connectivity/useConnectivity";
import { useOfflineStatus } from "./serviceWorkerRegistration";
import { useDeferredTasks } from "./deferredTaskManager";
export function OfflineReadiness({ storageMode }: { storageMode: string }) {
  const offline = useOfflineStatus(),
    connectivity = useConnectivityLabel(),
    deferred = useDeferredTasks();
  const local =
    typeof BigInt === "function" && typeof performance.now === "function";
  return (
    <section className="panel offline-readiness">
      <h2>Offline readiness</h2>
      <p>
        Service Worker: {offline.registration}. Application cache:{" "}
        <strong>
          {offline.ready
            ? "Ready for offline refresh"
            : "Not yet ready for offline refresh"}
        </strong>
        {offline.ready ? ` · ${offline.assets} verified public resources` : ""}.
      </p>
      {offline.registration === "development" && (
        <p>
          Use the production build to install the offline application cache.
        </p>
      )}
      {offline.updateWaiting && (
        <p>
          An update is waiting. Save or finish your workspace, then close all
          DataShadow tabs and reopen. Updates never force a reload.
        </p>
      )}
      <p>
        Local computation:{" "}
        {local
          ? "Available in this loaded browser"
          : "Required browser capabilities unavailable"}
        . Backend reachability: {connectivity.label}. Storage mode:{" "}
        {storageMode}. Active deferred tasks:{" "}
        {
          deferred.filter((e) => !["COMPLETED", "CANCELLED"].includes(e.status))
            .length
        }
        .
      </p>
      <p>
        First-time offline visits are not guaranteed. Only public application
        assets are cached; personal data and remote results are excluded.
        Browser storage may be cleared or evicted.
      </p>
      <button
        className="button secondary"
        disabled={connectivity.state === "CHECKING"}
        onClick={() => void connectivity.retry()}
      >
        Check connectivity
      </button>
      {connectivity.lastDurationMs !== null && (
        <p>
          Last health-check attempt: {connectivity.lastDurationMs.toFixed(1)} ms
          (
          {connectivity.backend === "available"
            ? "response received"
            : "failed or timed out"}
          ), {connectivity.checkedAt}. This is not pure network latency.
        </p>
      )}
    </section>
  );
}
