import { getHealth } from "../../services/api";
import { sessionEvents } from "./events";
export type ConnectivityState =
  | "ONLINE"
  | "DEGRADED"
  | "BACKEND_UNAVAILABLE"
  | "OFFLINE"
  | "CHECKING";
export interface ConnectivitySnapshot {
  state: ConnectivityState;
  browserOnline: boolean;
  backend: "checking" | "available" | "unavailable";
  lastDurationMs: number | null;
  checkedAt: string | null;
  failures: number;
  nextCheckMs: number | null;
}
export const connectivityConfig = {
  timeoutMs: 4000,
  slowMs: 1500,
  normalIntervalMs: 30000,
  degradedIntervalMs: 60000,
  initialBackoffMs: 5000,
  maxBackoffMs: 120000,
  recentFailureMs: 60000,
};
export class ConnectivityManager {
  private snapshot: ConnectivitySnapshot = {
    state: "CHECKING",
    browserOnline: true,
    backend: "checking",
    lastDurationMs: null,
    checkedAt: null,
    failures: 0,
    nextCheckMs: null,
  };
  private listeners = new Set<() => void>();
  private refs = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending: AbortController | null = null;
  private epoch = 0;
  private lastFailure = -Infinity;
  private checking: Promise<void> | null = null;
  constructor(
    private probe = getHealth,
    private config = connectivityConfig,
    private online = () => navigator.onLine,
    private now = () => performance.now(),
    private target: Pick<
      Window,
      "addEventListener" | "removeEventListener"
    > = window,
  ) {}
  getSnapshot = () => this.snapshot;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(change: Partial<ConnectivitySnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((fn) => fn());
  }
  private offline = () => {
    this.epoch++;
    this.pending?.abort();
    this.pending = null;
    this.checking = null;
    clearTimeout(this.timer);
    this.update({
      state: "OFFLINE",
      browserOnline: false,
      backend: "unavailable",
      nextCheckMs: null,
    });
    sessionEvents.record("Connection lost");
  };
  private onlineEvent = () => {
    this.update({ browserOnline: true });
    void this.check();
  };
  start = () => {
    if (this.refs++ === 0) {
      this.lastFailure = -Infinity;
      this.update({
        state: this.online() ? "CHECKING" : "OFFLINE",
        browserOnline: this.online(),
        backend: this.online() ? "checking" : "unavailable",
        lastDurationMs: null,
        checkedAt: null,
        failures: 0,
        nextCheckMs: null,
      });
      this.target.addEventListener("online", this.onlineEvent);
      this.target.addEventListener("offline", this.offline);
      if (this.online()) void this.check();
    }
    return () => {
      if (--this.refs === 0) {
        this.epoch++;
        this.pending?.abort();
        this.pending = null;
        this.checking = null;
        clearTimeout(this.timer);
        this.target.removeEventListener("online", this.onlineEvent);
        this.target.removeEventListener("offline", this.offline);
      }
    };
  };
  check = (): Promise<void> => {
    if (this.checking) return this.checking;
    clearTimeout(this.timer);
    const controller = new AbortController();
    this.pending = controller;
    const epoch = ++this.epoch;
    const start = this.now();
    const previous = this.snapshot.state;
    const previouslyUnavailable = this.snapshot.backend === "unavailable";
    this.update({
      state: "CHECKING",
      browserOnline: this.online(),
      nextCheckMs: null,
    });
    let timeout: ReturnType<typeof setTimeout>;
    const bounded = new Promise<void>((resolve, reject) => {
      timeout = setTimeout(() => {
        controller.abort();
        reject(Error("timeout"));
      }, this.config.timeoutMs);
      controller.signal.addEventListener(
        "abort",
        () => reject(Error("cancelled")),
        { once: true },
      );
      this.probe(controller.signal).then(resolve, reject);
    });
    this.checking = bounded
      .then(() => {
        if (epoch !== this.epoch) return;
        const duration = this.now() - start;
        const degraded =
          duration >= this.config.slowMs ||
          this.now() - this.lastFailure < this.config.recentFailureMs;
        this.update({
          state: degraded ? "DEGRADED" : "ONLINE",
          backend: "available",
          lastDurationMs: duration,
          checkedAt: new Date().toISOString(),
          failures: 0,
        });
        if (previous === "OFFLINE" || previouslyUnavailable)
          sessionEvents.record("Connection restored");
      })
      .catch(() => {
        if (epoch !== this.epoch) return;
        this.lastFailure = this.now();
        this.update({
          state: this.online() ? "BACKEND_UNAVAILABLE" : "OFFLINE",
          backend: "unavailable",
          lastDurationMs: this.now() - start,
          checkedAt: new Date().toISOString(),
          failures: this.snapshot.failures + 1,
        });
        sessionEvents.record("Health check failure");
        if (previous !== "BACKEND_UNAVAILABLE")
          sessionEvents.record("Backend unavailable");
      })
      .finally(() => {
        clearTimeout(timeout);
        if (epoch !== this.epoch) return;
        this.pending = null;
        this.checking = null;
        if (!this.refs || !this.online()) return;
        const delay = this.snapshot.failures
          ? Math.min(
              this.config.maxBackoffMs,
              this.config.initialBackoffMs *
                2 ** Math.min(this.snapshot.failures - 1, 8),
            )
          : this.snapshot.state === "DEGRADED"
            ? this.config.degradedIntervalMs
            : this.config.normalIntervalMs;
        this.update({ nextCheckMs: delay });
        this.timer = setTimeout(() => void this.check(), delay);
      });
    return this.checking;
  };
}
export const connectivityManager = new ConnectivityManager();
