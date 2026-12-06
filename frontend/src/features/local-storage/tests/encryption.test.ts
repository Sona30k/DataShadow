// @vitest-environment node
import { expect, test } from "vitest";
import {
  encryptWorkspace,
  decryptWorkspace,
  validEncryptedRecord,
} from "../encryption";
import { sampleData } from "../../data-input/model";

const passphrase = "Synthetic demo passphrase 7!";
test("actual AES-GCM/PBKDF2 round trip; ciphertext and metadata contain no plaintext/key/passphrase", async () => {
  const record = await encryptWorkspace(sampleData, passphrase);
  expect(validEncryptedRecord(record)).toBe(true);
  expect(record).toMatchObject({
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations: 600000,
    cipher: "AES-GCM-256",
  });
  expect(await decryptWorkspace(record, passphrase)).toEqual(sampleData);
  const serialized = JSON.stringify(record);
  for (const value of [
    sampleData.fullName,
    sampleData.email,
    passphrase,
    "monthlyIncome",
    '"key"',
  ])
    expect(serialized).not.toContain(value);
});
test("fresh salts and IVs per operation; wrong passphrase, tampering and unsupported metadata reject without plaintext", async () => {
  const first = await encryptWorkspace(sampleData, passphrase),
    second = await encryptWorkspace(sampleData, passphrase);
  expect(first.iv).not.toBe(second.iv);
  expect(first.salt).not.toBe(second.salt);
  expect(first.ciphertext).not.toBe(second.ciphertext);
  for (const [record, password] of [
    [first, "incorrect synthetic passphrase"],
    [
      {
        ...first,
        ciphertext:
          (first.ciphertext[0] === "A" ? "B" : "A") + first.ciphertext.slice(1),
      },
      passphrase,
    ],
    [{ ...first, iterations: 1 }, passphrase],
    [{ ...first, profile: sampleData }, passphrase],
  ] as const)
    await expect(decryptWorkspace(record, password)).rejects.toThrow(
      "Unable to unlock workspace",
    );
});
test("plaintext and invalid record shapes cannot pass storage validation", async () => {
  expect(validEncryptedRecord(sampleData)).toBe(false);
  expect(validEncryptedRecord({ ciphertext: JSON.stringify(sampleData) })).toBe(
    false,
  );
  await expect(encryptWorkspace(sampleData, "short")).rejects.toThrow();
  await expect(
    encryptWorkspace(
      { ...sampleData, password: "not allowed" } as never,
      passphrase,
    ),
  ).rejects.toThrow();
});
