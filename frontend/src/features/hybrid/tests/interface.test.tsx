import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
import { HybridPanel } from "../HybridPanel";
import { sampleData } from "../../data-input/model";
import { result, response } from "../../computation/tests/remoteFixtures";
import { auditStore } from "../../privacy-audit/auditStore";
import { PrivacyAudit } from "../../privacy-audit/PrivacyAudit";
afterEach(() => {
  cleanup();
  auditStore.clear();
});
test("all navigation pages are functional and contain no development phase labels", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(Error("offline"));
  const user = userEvent.setup();
  render(<App />);
  const nav = screen.getByRole("navigation");
  const names = within(nav)
    .getAllByRole("button")
    .map((b) => b.textContent!);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) {
    await user.click(within(nav).getByRole("button", { name }));
    expect(
      screen.getByRole("heading", { level: 1, name: name === "Data Input" ? "Data input" : name }),
    ).toBeTruthy();
    expect(document.body.textContent).not.toMatch(
      /phase\s*\d|coming soon|future work|foundation|upcoming phase/i,
    );
  }
});
test("hybrid UI requires approval, shows actual comparison and invalidates source edits", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) =>
    response(
      String(url).endsWith("/api/health")
        ? { status: "ok" }
        : result(JSON.parse(String(init?.body)).task_id),
    ),
  );
  const user = userEvent.setup(),
    view = render(<HybridPanel profile={{ ...sampleData }} />);
  await user.click(screen.getByRole("button", { name: "Prepare comparison" }));
  await screen.findByTestId("hybrid-preview");
  await user.click(
    screen.getByRole("button", { name: "Run personalized comparison" }),
  );
  await screen.findByText("Blocked", { exact: true });
  await user.click(screen.getByLabelText("Approve comparison payload"));
  await user.dblClick(
    screen.getByRole("button", { name: "Run personalized comparison" }),
  );
  await screen.findByLabelText("Personalized comparison");
  expect(
    screen.getByText("19.00 percentage points above the reference mean."),
  ).toBeTruthy();
  expect(auditStore.getSnapshot().remoteInitiated).toBe(1);
  view.rerender(
    <HybridPanel profile={{ ...sampleData, monthlyIncome: "5100" }} />,
  );
  expect(screen.queryByLabelText("Personalized comparison")).toBeNull();
  expect(screen.queryByLabelText("Approve comparison payload")).toBeNull();
});
test("audit renders measured counters, filters and clear without network requests", async () => {
  const fetch = vi.spyOn(globalThis, "fetch");
  auditStore.clear();
  auditStore.record("localCompleted", {
    taskId: "savingsRate",
    location: "LOCAL",
  });
  auditStore.record("permitted", {
    taskId: "income_band_benchmark",
    bytes: 77,
    approved: true,
    guard: "permitted",
  });
  auditStore.record("reconstructed", {
    taskId: "personal_income",
    location: "HYBRID",
  });
  const user = userEvent.setup();
  render(<PrivacyAudit storageMode="Memory-only" />);
  expect(screen.getByText("77")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Audit filter"), "hybrid");
  expect(
    screen.getByText("Personalized result reconstructed", {
      selector: "summary span",
    }),
  ).toBeTruthy();
  expect(
    screen.queryByText("Transmission permitted", { selector: "summary span" }),
  ).toBeNull();
  await user.click(screen.getByRole("button", { name: "Clear Audit" }));
  expect(screen.getByText(/No matching events yet/)).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
});
