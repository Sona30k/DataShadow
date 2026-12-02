import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { getHealth } from "./services/api";
import { validateData } from "./utils/validation";
import { sampleData } from "./features/data-input/model";
afterEach(cleanup);
test("load, edit, navigate and clear remain local even with backend offline", async () => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("offline"));
  const storage = vi.spyOn(Storage.prototype, "setItem");
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("Backend unavailable");
  await user.click(screen.getByRole("button", { name: "Open data input" }));
  const initialRequests = fetchMock.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  const name = screen.getByLabelText("Full name") as HTMLInputElement;
  expect(name.value).toBe("Alex Example");
  await user.clear(name);
  await user.type(name, "Synthetic Person");
  expect(screen.getByText("Synthetic Person")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Validate locally" }));
  expect(screen.getByRole("status").textContent).toContain(
    "All fields are valid",
  );
  await user.click(screen.getByRole("button", { name: "Data Classification" }));
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(
    "Synthetic Person",
  );
  await user.click(screen.getByRole("button", { name: "Clear Data" }));
  expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(
    "",
  );
  expect(screen.getAllByText("Not entered")).toHaveLength(9);
  expect(fetchMock).toHaveBeenCalledTimes(initialRequests);
  expect(storage).not.toHaveBeenCalled();
});
test("health request contains no personal data, credentials or query", async () => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify({ status: "ok" })));
  const signal = new AbortController().signal;
  await getHealth(signal);
  expect(fetchMock).toHaveBeenCalledWith("http://127.0.0.1:8000/api/health", {
    method: "GET",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal,
  });
});
test("validation rejects malformed and out-of-range input", () => {
  expect(validateData(sampleData)).toEqual({});
  const errors = validateData({
    ...sampleData,
    email: "invalid",
    phone: "abc",
    age: "121",
    monthlyIncome: "-1",
    city: " ",
  });
  expect(Object.keys(errors).sort()).toEqual([
    "age",
    "city",
    "email",
    "monthlyIncome",
    "phone",
  ]);
});
test("a fresh application mount starts without previous form data", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
  const user = userEvent.setup();
  const first = render(<App />);
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  first.unmount();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(
    "",
  );
});
