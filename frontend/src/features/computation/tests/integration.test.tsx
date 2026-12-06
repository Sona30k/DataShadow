import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
afterEach(cleanup);
async function setup() {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("offline"));
  const storage = vi.spyOn(Storage.prototype, "setItem");
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("Backend unavailable");
  const navigate = async (name: string) => {
    await user.click(
      within(screen.getByRole("navigation")).getByRole("button", { name }),
    );
    if (name === "Execution Engine")
      await user.click(
        screen.getByRole("button", { name: "Local Computation" }),
      );
  };
  await navigate("Data Input");
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  await navigate("Execution Engine");
  return { fetch, storage, user, navigate };
}
test("runs individual and all tasks locally with actual outputs, metadata, history and no requests", async () => {
  const { fetch, storage, user, navigate } = await setup();
  const initialRequests = fetch.mock.calls.length;
  await user.click(
    screen.getByRole("button", { name: "Run Computation: Monthly Savings" }),
  );
  expect(await screen.findByText("2,200.00 CU")).toBeTruthy();
  expect(
    screen.getByRole("table", { name: "Local execution history" }),
  ).toBeTruthy();
  await user.click(
    screen.getByRole("button", { name: "Run All Computations" }),
  );
  await waitFor(() => expect(screen.getAllByText("44.00%")).toHaveLength(2));
  expect(screen.getAllByText("56.00%")).toHaveLength(2);
  expect(screen.getAllByText("60,000.00 CU")).toHaveLength(2);
  expect(screen.getAllByText("26,400.00 CU")).toHaveLength(2);
  const history = screen.getByRole("table", {
    name: "Local execution history",
  });
  expect(within(history).getAllByRole("row")).toHaveLength(8);
  expect(history.textContent).not.toContain("2,200");
  expect(fetch).toHaveBeenCalledTimes(initialRequests);
  expect(storage).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Clear Results" }));
  expect(
    screen.getByText(
      "No computations run yet. Choose a task to calculate locally.",
    ),
  ).toBeTruthy();
  expect(
    screen.getByRole("table", { name: "Local execution history" }),
  ).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Clear History" }));
  expect(screen.getByText("No execution history.")).toBeTruthy();
  await navigate("Data Input");
  expect(
    (screen.getByLabelText("Monthly income") as HTMLInputElement).value,
  ).toBe("5000");
  await navigate("Overview");
  expect(screen.getByText(/7 task executions this session/)).toBeTruthy();
});
test("changed and cleared inputs invalidate dependent results only", async () => {
  const { user, navigate } = await setup();
  await user.click(
    screen.getByRole("button", { name: "Run All Computations" }),
  );
  await screen.findAllByText("44.00%");
  await navigate("Data Input");
  const expenses = screen.getByLabelText("Monthly expenses");
  await user.clear(expenses);
  await user.type(expenses, "6000");
  await navigate("Execution Engine");
  expect(screen.queryByText("2,200.00 CU")).toBeNull();
  expect(screen.getByText("60,000.00 CU")).toBeTruthy();
  await user.click(
    screen.getByRole("button", { name: "Run Computation: Monthly Savings" }),
  );
  expect(await screen.findByText("-1,000.00 CU")).toBeTruthy();
  await navigate("Data Input");
  await user.click(screen.getByRole("button", { name: "Clear Data" }));
  await navigate("Execution Engine");
  expect(
    screen.getByText(
      "No computations run yet. Choose a task to calculate locally.",
    ),
  ).toBeTruthy();
  await user.click(
    screen.getByRole("button", { name: "Run Computation: Monthly Savings" }),
  );
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("Required amounts");
});
test("zero income shows unavailable rates and unrelated edits preserve results", async () => {
  const { user, navigate } = await setup();
  await navigate("Data Input");
  const income = screen.getByLabelText("Monthly income");
  await user.clear(income);
  await user.type(income, "0");
  await navigate("Execution Engine");
  await user.click(
    screen.getByRole("button", { name: "Run Computation: Savings Rate" }),
  );
  expect(
    await screen.findByText(
      "Percentage unavailable because monthly income is zero.",
    ),
  ).toBeTruthy();
  await navigate("Data Input");
  await user.clear(screen.getByLabelText("Full name"));
  await user.type(screen.getByLabelText("Full name"), "Other Synthetic");
  await navigate("Execution Engine");
  expect(
    screen.getByText("Percentage unavailable because monthly income is zero."),
  ).toBeTruthy();
});
