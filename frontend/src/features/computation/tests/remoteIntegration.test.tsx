import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
import { RemoteTaskCard } from "../components/RemoteTaskCard";
import { catalog, response, result } from "./remoteFixtures";
import type { RemoteTaskId } from "../remoteTypes";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function setup() {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) => {
      if (String(url).endsWith("/tasks")) return response(catalog);
      if (String(url).endsWith("/execute"))
        return response(
          result(JSON.parse(String(init?.body)).task_id as RemoteTaskId),
        );
      return response({ status: "ok" });
    });
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("Backend available");
  const navigate = (name: string) =>
    user.click(
      within(screen.getByRole("navigation")).getByRole("button", { name }),
    );
  await navigate("Data Input");
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  await navigate("Execution Engine");
  await user.click(screen.getByRole("button", { name: "Local Computation" }));
  return { user, fetch, navigate };
}
test("local tasks stay separate; remote previews match requests, selectors exclude profile and history has metadata only", async () => {
  const { user, fetch, navigate } = await setup();
  const storage = vi.spyOn(Storage.prototype, "setItem");
  await user.click(
    screen.getByRole("button", { name: "Run All Computations" }),
  );
  await screen.findAllByText("44.00%");
  expect(
    fetch.mock.calls.filter(([url]) => String(url).includes("/computations/")),
  ).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Remote Computation" }));
  await screen.findByText("Backend catalog available.");
  expect(
    (screen.getByLabelText("Occupation category") as HTMLSelectElement).value,
  ).toBe("");
  for (const [id, name, label, category] of [
    ["savings_benchmark", "Savings Benchmark", "", ""],
    ["expense_benchmark", "Expense Benchmark", "", ""],
    [
      "occupation_benchmark",
      "Occupation Benchmark",
      "Occupation category",
      "student",
    ],
    [
      "regional_benchmark",
      "Regional Benchmark",
      "Demonstration region",
      "demo_north",
    ],
  ]) {
    const card = within(screen.getByRole("article", { name }));
    if (label) {
      await user.selectOptions(card.getByLabelText(label), category);
      await user.click(card.getByRole("checkbox"));
    }
    const preview = card.getByText((text) =>
      text.startsWith('{"task_id":'),
    ).textContent;
    await user.click(
      card.getByRole("button", { name: "Run Remote Computation" }),
    );
    await card.findByText("Backend result · completed");
    const call = fetch.mock.calls
      .filter(([, init]) => init?.method === "POST")
      .at(-1);
    expect(call?.[1]?.body).toBe(preview);
    expect(JSON.parse(String(call?.[1]?.body)).task_id).toBe(id);
  }
  const history = screen.getByRole("table", { name: "Execution history" });
  expect(within(history).getAllByRole("row")).toHaveLength(11);
  expect(history.textContent).not.toContain("student");
  expect(history.textContent).not.toContain("25.00%");
  const sent = JSON.stringify(
    fetch.mock.calls.filter(([, init]) => init?.method === "POST"),
  );
  for (const excluded of [
    "monthlyIncome",
    "monthlyExpenses",
    "accountReference",
    "fullName",
    "email",
    "phone",
    "minorUnits",
    "classification",
  ])
    expect(sent).not.toContain(excluded);
  expect(storage).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Clear History" }));
  expect(screen.getByText("No execution history.")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Local Computation" }));
  expect(screen.getAllByText("2,200.00 CU").length).toBeGreaterThan(0);
  await navigate("Data Input");
  expect(
    (screen.getByLabelText("Monthly income") as HTMLInputElement).value,
  ).toBe("5000");
});
test("backend failure preserves local results and personal inputs; retry is user initiated", async () => {
  const { user, fetch } = await setup();
  await user.click(
    screen.getByRole("button", { name: "Run Computation: Monthly Savings" }),
  );
  await screen.findByText("2,200.00 CU");
  await user.click(screen.getByRole("button", { name: "Remote Computation" }));
  await screen.findByText("Backend catalog available.");
  fetch.mockRejectedValue(new Error("offline private detail"));
  const card = within(
    screen.getByRole("article", { name: "Savings Benchmark" }),
  );
  await user.click(
    card.getByRole("button", { name: "Run Remote Computation" }),
  );
  expect((await card.findByRole("alert")).textContent).toContain(
    "Backend unavailable",
  );
  const count = fetch.mock.calls.length;
  await act(async () => {
    await Promise.resolve();
  });
  expect(fetch).toHaveBeenCalledTimes(count);
  fetch.mockResolvedValue(response(result()));
  await user.click(card.getByRole("button", { name: "Retry" }));
  await card.findByText("Backend result · completed");
  await user.click(screen.getByRole("button", { name: "Local Computation" }));
  expect(screen.getAllByText("2,200.00 CU").length).toBeGreaterThan(0);
});
test("category changes discard stale responses and unmount aborts outstanding request", async () => {
  const deferred: {
    resolve: (value: Response) => void;
    signal?: AbortSignal | null;
  }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(
    (_url, init) =>
      new Promise((resolve) =>
        deferred.push({ resolve, signal: init?.signal }),
      ),
  );
  const history = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <RemoteTaskCard taskId="occupation_benchmark" onHistory={history} />,
  );
  await user.selectOptions(
    screen.getByLabelText("Occupation category"),
    "student",
  );
  await user.click(screen.getByRole("checkbox"));
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  await user.selectOptions(
    screen.getByLabelText("Occupation category"),
    "salaried",
  );
  await user.click(screen.getByRole("checkbox"));
  expect(deferred[0].signal?.aborted).toBe(true);
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  await act(async () =>
    deferred[1].resolve(response(result("occupation_benchmark"))),
  );
  await screen.findByText("Backend result · completed");
  await act(async () =>
    deferred[0].resolve(response(result("occupation_benchmark"))),
  );
  expect(history).toHaveBeenCalledTimes(1);
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  view.unmount();
  expect(deferred[2].signal?.aborted).toBe(true);
  await act(async () =>
    deferred[2].resolve(response(result("occupation_benchmark"))),
  );
  expect(history).toHaveBeenCalledTimes(1);
});
test("cancel control reports cancellation and records no request body in history", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener("abort", () =>
          reject(new Error("aborted")),
        ),
      ),
  );
  const history = vi.fn();
  const user = userEvent.setup();
  render(<RemoteTaskCard taskId="savings_benchmark" onHistory={history} />);
  await user.click(
    screen.getByRole("button", { name: "Run Remote Computation" }),
  );
  await user.click(screen.getByRole("button", { name: "Cancel request" }));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Remote request cancelled.",
  );
  await waitFor(() => expect(history).toHaveBeenCalledTimes(1));
  expect(history.mock.calls[0][0]).toMatchObject({
    status: "cancelled",
    durationMs: null,
    location: "REMOTE",
  });
  expect(history.mock.calls[0][0]).not.toHaveProperty("parameters");
  expect(history.mock.calls[0][0]).not.toHaveProperty("body");
});
