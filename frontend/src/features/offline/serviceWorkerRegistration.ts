import { useEffect, useSyncExternalStore } from "react";
interface OfflineStatus {
  registration:
    | "development"
    | "unsupported"
    | "registering"
    | "active"
    | "failed";
  ready: boolean;
  assets: number;
  cache: string | null;
  updateWaiting: boolean;
}
let status: OfflineStatus = {
  registration: import.meta.env.PROD ? "registering" : "development",
  ready: false,
  assets: 0,
  cache: null,
  updateWaiting: false,
};
const listeners = new Set<() => void>();
let started = false;
const update = (change: Partial<OfflineStatus>) => {
  status = { ...status, ...change };
  listeners.forEach((fn) => fn());
};
async function inspect(registration: ServiceWorkerRegistration) {
  const worker = navigator.serviceWorker.controller ?? registration.active;
  if (!worker) return;
  const channel = new MessageChannel();
  const timeout = setTimeout(() => {
    channel.port1.close();
    update({ ready: false });
  }, 3000);
  channel.port1.onmessage = (event) => {
    clearTimeout(timeout);
    channel.port1.close();
    const data = event.data as {
      ready?: boolean;
      count?: number;
      cache?: string;
    };
    update({
      registration: "active",
      ready: data.ready === true && !!navigator.serviceWorker.controller,
      assets: typeof data.count === "number" ? data.count : 0,
      cache: typeof data.cache === "string" ? data.cache : null,
      updateWaiting: !!registration.waiting,
    });
  };
  worker.postMessage({ type: "CACHE_STATUS" }, [channel.port2]);
}
async function register() {
  if (started || !import.meta.env.PROD) return;
  started = true;
  if (!("serviceWorker" in navigator) || !window.isSecureContext) {
    update({ registration: "unsupported" });
    return;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration("/");
    const registration =
      existing ??
      (await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      }));
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => void inspect(registration),
    );
    const watchInstallation = () => {
      const installing = registration.installing;
      installing?.addEventListener("statechange", () => {
        if (installing.state === "redundant" && !registration.active)
          update({ registration: "failed", ready: false });
        else void inspect(registration);
      });
    };
    registration.addEventListener("updatefound", watchInstallation);
    watchInstallation();
    // An installed worker can report its cache without an offline update fetch.
    await inspect(registration);
    if (existing && navigator.onLine)
      void registration.update().catch(() => {});
    await navigator.serviceWorker.ready;
    await inspect(registration);
  } catch {
    update({ registration: "failed", ready: false });
  }
}
export function useOfflineStatus() {
  const value = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => status,
  );
  useEffect(() => {
    void register();
  }, []);
  return value;
}
