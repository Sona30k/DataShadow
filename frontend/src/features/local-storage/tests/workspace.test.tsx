import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../../App";
import { encryptedWorkspaceStore as store } from "../encryptedWorkspaceStore";
import {
  encryptWorkspace,
  decryptWorkspace,
  type EncryptedWorkspace,
} from "../encryption";
import { sampleData } from "../../data-input/model";
import { response } from "../../computation/tests/remoteFixtures";
vi.mock("../encryption", async (original) => ({
  ...(await original<typeof import("../encryption")>()),
  encryptWorkspace: vi.fn(),
  decryptWorkspace: vi.fn(),
}));
let saved: EncryptedWorkspace | null = null;
const fixture: EncryptedWorkspace = {
  version: 1,
  kdf: "PBKDF2-SHA256",
  iterations: 600000,
  cipher: "AES-GCM-256",
  salt: "synthetic-salt",
  iv: "synthetic-iv",
  ciphertext: "synthetic-ciphertext",
};
beforeEach(() => {
  saved = null;
  vi.stubGlobal("indexedDB", {});
  vi.stubGlobal("crypto", {
    randomUUID: () => `test-${Math.random()}`,
    subtle: {},
  });
  vi.spyOn(store, "read").mockImplementation(async () => saved);
  vi.spyOn(store, "save").mockImplementation(async (record) => {
    saved = record;
  });
  vi.spyOn(store, "delete").mockImplementation(async () => {
    saved = null;
  });
  vi.mocked(encryptWorkspace).mockResolvedValue(fixture);
  vi.mocked(decryptWorkspace).mockImplementation(
    async (_record, passphrase) => {
      if (passphrase !== "Synthetic passphrase") throw Error("invalid");
      return { ...sampleData };
    },
  );
  vi.spyOn(globalThis, "fetch").mockResolvedValue(response({ status: "ok" }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
test("persistence remains opt-in; save, lock, wrong/correct unlock, and delete update state without transmitting secrets", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  await user.click(screen.getByRole("button", { name: "Load Sample Data" }));
  await user.click(screen.getByRole("button", { name: "Local Workspace" }));
  expect(
    (
      screen.getByRole("button", {
        name: "Save workspace",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(store.save).not.toHaveBeenCalled();
  await user.click(screen.getByLabelText("Enable encrypted local workspace"));
  await user.type(
    screen.getByLabelText("Workspace passphrase"),
    "Synthetic passphrase",
  );
  await user.click(screen.getByRole("button", { name: "Save workspace" }));
  await screen.findByText("Encrypted workspace saved on this device.");
  expect(encryptWorkspace).toHaveBeenCalledWith(
    sampleData,
    "Synthetic passphrase",
  );
  expect(store.save).toHaveBeenCalledWith(fixture);
  expect(
    (screen.getByLabelText("Workspace passphrase") as HTMLInputElement).value,
  ).toBe("");
  await user.click(screen.getByRole("button", { name: "Lock workspace" }));
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  expect(
    (screen.getByLabelText("Monthly income") as HTMLInputElement).value,
  ).toBe("");
  await user.click(screen.getByRole("button", { name: "Local Workspace" }));
  await user.type(
    screen.getByLabelText("Workspace passphrase"),
    "Incorrect passphrase",
  );
  await user.click(
    screen.getByRole("button", { name: "Unlock saved workspace" }),
  );
  await screen.findByText(
    "Unable to unlock workspace. Check your passphrase and saved record.",
  );
  await user.type(
    screen.getByLabelText("Workspace passphrase"),
    "Synthetic passphrase",
  );
  await user.click(
    screen.getByRole("button", { name: "Unlock saved workspace" }),
  );
  await screen.findByText("Workspace unlocked into memory.");
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  expect(
    (screen.getByLabelText("Monthly income") as HTMLInputElement).value,
  ).toBe("5000");
  await user.click(screen.getByRole("button", { name: "Clear Data" }));
  expect(saved).toEqual(fixture);
  await user.click(screen.getByRole("button", { name: "Local Workspace" }));
  await user.click(
    screen.getByRole("button", { name: "Delete saved workspace" }),
  );
  await screen.findByText(
    "Saved encrypted record deleted. Current memory data is unchanged.",
  );
  expect(saved).toBeNull();
  expect(store.delete).toHaveBeenCalledOnce();
  for (const [, options] of vi.mocked(fetch).mock.calls)
    expect(options?.body).toBeUndefined();
});
test("locking while unlock is pending prevents late plaintext restoration", async () => {
  saved = fixture;
  let resolve: (value: typeof sampleData) => void = () => {};
  vi.mocked(decryptWorkspace).mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Local Workspace" }));
  await user.type(
    screen.getByLabelText("Workspace passphrase"),
    "Synthetic passphrase",
  );
  await user.click(
    screen.getByRole("button", { name: "Unlock saved workspace" }),
  );
  await screen.findByText("Processing locally…");
  await user.click(screen.getByRole("button", { name: "Lock workspace" }));
  resolve({ ...sampleData });
  await waitFor(() =>
    expect(screen.queryByText("Processing locally…")).toBeNull(),
  );
  await user.click(screen.getByRole("button", { name: "Data Input" }));
  expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(
    "",
  );
});
