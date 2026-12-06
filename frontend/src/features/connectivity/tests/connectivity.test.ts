import { afterEach, expect, test, vi } from "vitest";
import {
  ConnectivityManager,
  connectivityConfig,
} from "../connectivityManager";
import { sessionEvents } from "../events";
afterEach(() => {
  vi.useRealTimers();
  sessionEvents.clear();
});
function fixture(probe: (signal: AbortSignal) => Promise<void>) {
  let online = true;
  const target = new EventTarget();
  const manager = new ConnectivityManager(
    probe,
    { ...connectivityConfig, normalIntervalMs: 30000 },
    () => online,
    () => Date.now(),
    target as Window,
  );
  return {
    manager,
    target,
    setOnline: (value: boolean) => {
      online = value;
    },
  };
}
test("initial checking, measured success, shared start, and listener/timer cleanup", async () => {
  vi.useFakeTimers();
  let resolve: () => void = () => {};
  const probe = vi.fn(
    () =>
      new Promise<void>((r) => {
        resolve = r;
      }),
  );
  const { manager, target } = fixture(probe);
  const stop = manager.start(),
    stop2 = manager.start();
  expect(probe).toHaveBeenCalledTimes(1);
  expect(manager.getSnapshot().state).toBe("CHECKING");
  await vi.advanceTimersByTimeAsync(75);
  resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(manager.getSnapshot()).toMatchObject({
    state: "ONLINE",
    backend: "available",
    lastDurationMs: 75,
    nextCheckMs: 30000,
  });
  stop();
  stop2();
  target.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(120000);
  expect(probe).toHaveBeenCalledTimes(1);
});
test("offline pauses polling, online events are advisory and coalesce; failed probes back off", async () => {
  vi.useFakeTimers();
  const probe = vi.fn().mockRejectedValue(Error("private"));
  const { manager, target, setOnline } = fixture(probe);
  const stop = manager.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(manager.getSnapshot()).toMatchObject({
    state: "BACKEND_UNAVAILABLE",
    failures: 1,
    nextCheckMs: 5000,
  });
  await vi.advanceTimersByTimeAsync(5000);
  expect(manager.getSnapshot()).toMatchObject({
    failures: 2,
    nextCheckMs: 10000,
  });
  setOnline(false);
  target.dispatchEvent(new Event("offline"));
  expect(manager.getSnapshot().state).toBe("OFFLINE");
  await vi.advanceTimersByTimeAsync(120000);
  expect(probe).toHaveBeenCalledTimes(2);
  setOnline(true);
  target.dispatchEvent(new Event("online"));
  target.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  expect(probe).toHaveBeenCalledTimes(3);
  expect(manager.getSnapshot().state).toBe("BACKEND_UNAVAILABLE");
  stop();
});
test("slow actual health duration is degraded; recent recovery remains degraded then becomes online", async () => {
  vi.useFakeTimers();
  let resolve: () => void = () => {};
  const probe = vi.fn(
    () =>
      new Promise<void>((r) => {
        resolve = r;
      }),
  );
  const { manager } = fixture(probe);
  const stop = manager.start();
  await vi.advanceTimersByTimeAsync(1600);
  resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(manager.getSnapshot()).toMatchObject({
    state: "DEGRADED",
    lastDurationMs: 1600,
    nextCheckMs: 60000,
  });
  stop();
  const f = fixture(
    vi
      .fn()
      .mockRejectedValueOnce(Error("offline"))
      .mockResolvedValue(undefined),
  );
  const end = f.manager.start();
  await vi.advanceTimersByTimeAsync(5000);
  expect(f.manager.getSnapshot().state).toBe("DEGRADED");
  await vi.advanceTimersByTimeAsync(60000);
  expect(f.manager.getSnapshot().state).toBe("ONLINE");
  expect(
    sessionEvents.getSnapshot().filter((e) => e.kind === "Connection restored"),
  ).toHaveLength(1);
  end();
});
test("bounded timeout works even when the network promise never settles; abort on stop discards stale completion", async () => {
  vi.useFakeTimers();
  let signal: AbortSignal;
  let resolve: () => void = () => {};
  const { manager } = fixture((s) => {
    signal = s;
    return new Promise<void>((r) => {
      resolve = r;
    });
  });
  const stop = manager.start();
  await vi.advanceTimersByTimeAsync(4000);
  expect(signal!.aborted).toBe(true);
  expect(manager.getSnapshot()).toMatchObject({
    state: "BACKEND_UNAVAILABLE",
    lastDurationMs: 4000,
  });
  stop();
  resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(manager.getSnapshot().state).toBe("BACKEND_UNAVAILABLE");
  expect(vi.getTimerCount()).toBe(0);
});
test("no initial automatic request when browser reports offline; explicit check can discover reachable backend", async () => {
  vi.useFakeTimers();
  const probe = vi.fn().mockResolvedValue(undefined);
  const f = fixture(probe);
  f.setOnline(false);
  const stop = f.manager.start();
  expect(f.manager.getSnapshot().state).toBe("OFFLINE");
  expect(probe).not.toHaveBeenCalled();
  await f.manager.check();
  expect(f.manager.getSnapshot()).toMatchObject({
    state: "ONLINE",
    browserOnline: false,
    backend: "available",
  });
  expect(vi.getTimerCount()).toBe(0);
  stop();
});
