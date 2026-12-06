import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
import {
  catalog,
  response,
  result,
} from "../../computation/tests/remoteFixtures";
import type { RemoteTaskId } from "../../computation/remoteTypes";
import { RemoteTaskCard } from "../../computation/components/RemoteTaskCard";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function setup() {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) => {
      if (String(url).endsWith("/execute"))
        return response(
          result(JSON.parse(String(init?.body)).task_id as RemoteTaskId),
        );
      if (String(url).endsWith("/tasks")) return response(catalog);
      return response({ status: "ok" });
    });
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("Backend available");
  await user.click(screen.getByRole("button", { name: "Open data input" }));
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  await user.click(
    within(screen.getByRole("navigation")).getByRole("button", {
      name: "Execution Engine",
    }),
  );
  await screen.findByText(
    "Browser indicator: online (advisory) · Backend: available",
  );
  return { user, fetch };
}
const postCalls = (fetch: Awaited<ReturnType<typeof setup>>["fetch"]) =>
  fetch.mock.calls.filter(([, options]) => options?.method === "POST");
test("automatic local evaluation and execution use real local engine; history and counts omit values", async () => {
  const { user, fetch } = await setup();
  expect(
    (screen.getByLabelText("Computation task") as HTMLSelectElement).options,
  ).toHaveLength(12);
  const count = fetch.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Evaluate Execution" }));
  expect(screen.getByRole("heading", { name: "Decision: LOCAL" })).toBeTruthy();
  expect(screen.getByText(/monthlyIncome · SENSITIVE/)).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(count);
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  expect(await screen.findByText("2,200.00 CU")).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(count);
  const history = screen.getByRole("table", { name: "Decision history" });
  expect(within(history).getAllByRole("row")).toHaveLength(3);
  expect(history.textContent).not.toContain("2,200");
  expect(history.textContent).not.toContain("5000");
  await user.click(
    screen.getByRole("button", { name: "Clear Decision History" }),
  );
  expect(screen.getByText("No decision history.")).toBeTruthy();
  await user.click(
    within(screen.getByRole("navigation")).getByRole("button", {
      name: "Overview",
    }),
  );
  expect(screen.getByText(/2 decisions this session/)).toBeTruthy();
});
test("category execution blocks without approval, uses exact preview after approval and revokes approval on edits", async () => {
  const { user, fetch } = await setup();
  await user.selectOptions(
    screen.getByLabelText("Computation task"),
    "occupation_benchmark",
  );
  await user.selectOptions(
    screen.getByLabelText("Automatic occupation category"),
    "student",
  );
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  expect(
    screen.getByRole("heading", { name: "Decision: BLOCKED" }),
  ).toBeTruthy();
  expect(postCalls(fetch)).toHaveLength(0);
  await user.click(
    screen.getByLabelText(
      "I approve transmitting this selected category for this task.",
    ),
  );
  const preview = screen.getByText(
    '{"task_id":"occupation_benchmark","parameters":{"occupation_category":"student"}}',
  ).textContent;
  await user.click(screen.getByRole("button", { name: "Evaluate Execution" }));
  expect(
    screen.getByRole("heading", { name: "Decision: REMOTE" }),
  ).toBeTruthy();
  expect(postCalls(fetch)).toHaveLength(0);
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  await screen.findByText("Backend result · completed");
  expect(postCalls(fetch)).toHaveLength(1);
  expect(postCalls(fetch)[0][1]?.body).toBe(preview);
  expect(
    screen.getByRole("table", { name: "Decision history" }).textContent,
  ).not.toContain("student");
  await user.selectOptions(
    screen.getByLabelText("Automatic occupation category"),
    "salaried",
  );
  expect(
    (
      screen.getByLabelText(
        "I approve transmitting this selected category for this task.",
      ) as HTMLInputElement
    ).checked,
  ).toBe(false);
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  expect(
    screen.getByRole("heading", { name: "Decision: BLOCKED" }),
  ).toBeTruthy();
  expect(postCalls(fetch)).toHaveLength(1);
  await user.selectOptions(
    screen.getByLabelText("Computation task"),
    "regional_benchmark",
  );
  expect(
    (
      screen.getByLabelText(
        "I approve transmitting this selected category for this task.",
      ) as HTMLInputElement
    ).checked,
  ).toBe(false);
});
test("backend failure is unavailable, while local input and execution remain usable", async () => {
  const { user, fetch } = await setup();
  fetch.mockRejectedValue(new Error("private connection detail"));
  await user.selectOptions(
    screen.getByLabelText("Computation task"),
    "savings_benchmark",
  );
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  await screen.findByRole("heading", { name: "Decision: UNAVAILABLE" });
  expect(postCalls(fetch)).toHaveLength(0);
  await user.selectOptions(
    screen.getByLabelText("Computation task"),
    "monthlySavings",
  );
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  await screen.findByText("2,200.00 CU");
  expect(postCalls(fetch)).toHaveLength(0);
});
test("simulator uses isolated synthetic context and makes no requests or production decisions", async () => {
  const { user, fetch } = await setup();
  const count = fetch.mock.calls.length;
  const simulator = within(
    screen.getByRole("region", { name: "Decision Simulator" }),
  );
  await user.selectOptions(
    simulator.getByLabelText("Example scenario"),
    "Unauthorized remote field",
  );
  await user.click(
    simulator.getByRole("button", { name: "Simulate Decision" }),
  );
  expect(simulator.getByText("Simulated decision: BLOCKED")).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(count);
  await user.selectOptions(
    simulator.getByLabelText("Example scenario"),
    "Both locations, prefer local",
  );
  await user.click(
    simulator.getByRole("button", { name: "Simulate Decision" }),
  );
  expect(simulator.getByText("Simulated decision: LOCAL")).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(count);
  expect(screen.getByText("No decision history.")).toBeTruthy();
});
test("automatic cancellation, retry and changed task discard stale results", async () => {
  const { user, fetch } = await setup();
  fetch.mockImplementation(async (url, init) => {
    if (!String(url).endsWith("/execute")) return response({ status: "ok" });
    return new Promise((_resolve, reject) =>
      init?.signal?.addEventListener("abort", () =>
        reject(new Error("aborted")),
      ),
    );
  });
  await user.selectOptions(
    screen.getByLabelText("Computation task"),
    "savings_benchmark",
  );
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  await user.click(
    await screen.findByRole("button", { name: "Cancel automatic execution" }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain("cancelled");
  fetch.mockImplementation(async (url) =>
    String(url).endsWith("/execute")
      ? response(result())
      : response({ status: "ok" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Retry automatic execution" }),
  );
  await screen.findByText("Backend result · completed");
  let resolveRequest: ((value: Response) => void) | undefined;
  fetch.mockImplementation(async (url) =>
    String(url).endsWith("/execute")
      ? new Promise((resolve) => {
          resolveRequest = resolve;
        })
      : response({ status: "ok" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Execute Automatically" }),
  );
  await user.selectOptions(
    screen.getByLabelText("Computation task"),
    "monthlySavings",
  );
  await act(async () => {
    resolveRequest?.(response(result()));
  });
  expect(screen.queryByText("Backend result · completed")).toBeNull();
});
test("manual remote section cannot bypass category approval and revokes it on changes", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(response(result("occupation_benchmark")));
  const user = userEvent.setup();
  render(<RemoteTaskCard taskId="occupation_benchmark" onHistory={vi.fn()} />);
  await user.selectOptions(
    screen.getByLabelText("Occupation category"),
    "student",
  );
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Approve transmission",
  );
  expect(fetch).not.toHaveBeenCalled();
  await user.click(screen.getByRole("checkbox"));
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  await screen.findByText("Backend result · completed");
  await user.selectOptions(
    screen.getByLabelText("Occupation category"),
    "salaried",
  );
  expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
    false,
  );
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  expect(fetch).toHaveBeenCalledTimes(1);
});
