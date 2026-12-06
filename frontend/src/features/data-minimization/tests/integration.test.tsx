import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
import { MinimizationPanel } from "../components/MinimizationPanel";
import { sampleData } from "../../data-input/model";
import { activityStore } from "../../network-activity/activityStore";
import {
  catalog,
  result,
  response,
} from "../../computation/tests/remoteFixtures";
let fetch: import("vitest").MockInstance<typeof globalThis.fetch>;
beforeEach(() => {
  activityStore.clear();
  fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) =>
      String(url).endsWith("/health")
        ? response({ status: "ok" })
        : String(url).endsWith("/tasks")
          ? response(catalog)
          : response(result(JSON.parse(String(init?.body)).task_id)),
    );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const posts = () =>
  fetch.mock.calls.filter(([, init]) => init?.method === "POST");
test("generate, blocked execute, approve, exact preview execute, same-band source change revokes approval and retry", async () => {
  const user = userEvent.setup();
  const view = render(<MinimizationPanel profile={{ ...sampleData }} />);
  await user.click(
    screen.getByRole("button", { name: "Generate Minimized Payload" }),
  );
  const preview = screen.getByTestId("minimized-preview").textContent;
  expect(preview).toBe(
    '{"task_id":"income_band_benchmark","parameters":{"income_band":"4000_6000"}}',
  );
  expect(screen.queryByText("alex@example.com")).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Validate and Execute" }),
  );
  expect(posts()).toHaveLength(0);
  expect(activityStore.getSnapshot().blocked).toBe(1);
  await user.click(screen.getByLabelText("Approve minimized transmission"));
  await user.click(
    screen.getByRole("button", { name: "Validate and Execute" }),
  );
  await screen.findByLabelText("Remote result");
  expect(posts()).toHaveLength(1);
  expect(posts()[0][1]?.body).toBe(preview);
  view.rerender(
    <MinimizationPanel profile={{ ...sampleData, monthlyIncome: "5100" }} />,
  );
  expect(screen.queryByLabelText("Approve minimized transmission")).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Generate Minimized Payload" }),
  );
  expect(
    (
      screen.getByLabelText(
        "Approve minimized transmission",
      ) as HTMLInputElement
    ).checked,
  ).toBe(false);
  await user.click(
    screen.getByRole("button", { name: "Validate and Execute" }),
  );
  expect(posts()).toHaveLength(1);
  const before = fetch.mock.calls.length;
  await user.selectOptions(screen.getByLabelText("Guard scenario"), "4");
  await user.click(
    screen.getByRole("button", { name: "Validate synthetic scenario" }),
  );
  expect(fetch.mock.calls.length).toBe(before);
});
test.each(["Automatic Execution", "Remote Computation"])(
  "%s integrates derived tasks and the same guard",
  async (mode) => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Data Input" }));
    await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
    await user.click(screen.getByRole("button", { name: "Execution Engine" }));
    let panel: HTMLElement;
    if (mode === "Automatic Execution") {
      await user.selectOptions(
        screen.getByLabelText("Computation task"),
        "age_group_benchmark",
      );
      panel = screen.getByLabelText("Age Group Benchmark minimization");
    } else {
      await user.click(screen.getByRole("button", { name: mode }));
      panel = screen.getByLabelText("Age Group Benchmark minimization");
    }
    const ui = within(panel);
    await user.click(
      ui.getByRole("button", { name: "Generate Minimized Payload" }),
    );
    await user.click(ui.getByRole("button", { name: "Validate and Execute" }));
    expect(posts()).toHaveLength(0);
    await user.click(ui.getByLabelText("Approve minimized transmission"));
    await user.click(ui.getByRole("button", { name: "Validate and Execute" }));
    await ui.findByLabelText("Remote result");
    expect(posts()[0][1]?.body).toBe(
      '{"task_id":"age_group_benchmark","parameters":{"age_group":"26_40"}}',
    );
    await user.click(screen.getByRole("button", { name: "Network Activity" }));
    expect(screen.getByText(/1 blocked attempts/)).toBeTruthy();
    expect(screen.queryByText("Alex Example")).toBeNull();
    await user.selectOptions(
      screen.getByLabelText("Activity filter"),
      "blocked",
    );
    expect(screen.getByText("blocked attempt / blocked")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Clear Activity" }));
    expect(screen.getByText("No activity since last clear.")).toBeTruthy();
  },
);
test("retry revalidates consent and cancellation discards late results", async () => {
  const user = userEvent.setup();
  render(<MinimizationPanel profile={{ ...sampleData }} />);
  await user.click(
    screen.getByRole("button", { name: "Generate Minimized Payload" }),
  );
  await user.click(screen.getByLabelText("Approve minimized transmission"));
  fetch.mockImplementation(async (url) => {
    if (String(url).endsWith("/health")) return response({ status: "ok" });
    throw Error("synthetic offline");
  });
  await user.click(
    screen.getByRole("button", { name: "Validate and Execute" }),
  );
  await screen.findByRole("button", { name: "Retry minimized request" });
  expect(posts()).toHaveLength(1);
  await user.click(screen.getByLabelText("Approve minimized transmission"));
  await user.click(
    screen.getByRole("button", { name: "Validate and Execute" }),
  );
  expect(posts()).toHaveLength(1);
  let resolve: (value: Response) => void = () => {};
  fetch.mockImplementation(async (url) =>
    String(url).endsWith("/health")
      ? response({ status: "ok" })
      : new Promise<Response>((r) => {
          resolve = r;
        }),
  );
  await user.click(screen.getByLabelText("Approve minimized transmission"));
  await user.click(
    screen.getByRole("button", { name: "Validate and Execute" }),
  );
  await waitFor(() => expect(posts()).toHaveLength(2));
  await user.selectOptions(
    screen.getByLabelText("Minimization task"),
    "age_group_benchmark",
  );
  resolve(response(result("income_band_benchmark")));
  await waitFor(() =>
    expect(screen.queryByLabelText("Remote result")).toBeNull(),
  );
});
