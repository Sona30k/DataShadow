import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
afterEach(cleanup);
test("profile classification follows load, edit, navigation, filtering and clear while offline", async () => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("offline"));
  const storage = vi.spyOn(Storage.prototype, "setItem");
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("Backend unavailable");
  const requests = fetchMock.mock.calls.length;
  const navigate = async (name: string) =>
    user.click(
      within(screen.getByRole("navigation")).getByRole("button", { name }),
    );
  await navigate("Data Classification");
  expect(screen.getByText("No profile data to classify yet")).toBeTruthy();
  await navigate("Data Input");
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  await navigate("Data Classification");
  expect(screen.getByTestId("classified-total").textContent).toBe("9");
  expect(screen.getAllByRole("row")).toHaveLength(10);
  await user.click(screen.getByRole("button", { name: "CRITICAL" }));
  expect(screen.getAllByRole("row")).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "UNKNOWN" }));
  expect(
    screen.getByText("No populated fields match this category."),
  ).toBeTruthy();
  await navigate("Data Input");
  const email = screen.getByLabelText("Email address");
  await user.clear(email);
  await user.type(email, "updated@example.com");
  await navigate("Data Classification");
  expect(screen.getByText("u***@example.com")).toBeTruthy();
  expect(screen.queryByText("updated@example.com")).toBeNull();
  await navigate("Data Input");
  expect(
    (screen.getByLabelText("Email address") as HTMLInputElement).value,
  ).toBe("updated@example.com");
  await user.click(screen.getByRole("button", { name: "Clear Data" }));
  await navigate("Data Classification");
  expect(screen.getByTestId("classified-total").textContent).toBe("0");
  expect(screen.queryByRole("table")).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(requests);
  expect(storage).not.toHaveBeenCalled();
});
test("playground uses the engine independently and never initiates requests", async () => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("offline"));
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("Backend unavailable");
  const requests = fetchMock.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Data Classification" }));
  await user.clear(screen.getByLabelText("Custom field name"));
  await user.type(screen.getByLabelText("Custom field name"), "api_key");
  await user.clear(screen.getByLabelText("Custom field value"));
  await user.type(
    screen.getByLabelText("Custom field value"),
    "synthetic-secret-1234",
  );
  await user.click(screen.getByRole("button", { name: "Classify Field" }));
  const result = screen.getByRole("status");
  expect(result.textContent).toContain("L3 · CRITICAL");
  expect(result.textContent).toContain("field.api-key");
  expect(result.textContent).toContain("********");
  expect(result.textContent).not.toContain("synthetic-secret-1234");
  expect(screen.getByTestId("classified-total").textContent).toBe("0");
  await user.click(screen.getByRole("button", { name: "Clear playground" }));
  expect(screen.queryByRole("status")).toBeNull();
  expect(
    (screen.getByLabelText("Custom field value") as HTMLInputElement).value,
  ).toBe("");
  expect(fetchMock).toHaveBeenCalledTimes(requests);
});
