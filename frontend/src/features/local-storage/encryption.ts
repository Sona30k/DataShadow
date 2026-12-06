import { emptyData } from "../data-input/model";
import type { PersonalData } from "../../types/personal-data";
export const KDF_ITERATIONS = 600000;
export interface EncryptedWorkspace {
  version: 1;
  kdf: "PBKDF2-SHA256";
  iterations: 600000;
  cipher: "AES-GCM-256";
  salt: string;
  iv: string;
  ciphertext: string;
}
const aad = new TextEncoder().encode(
  "DataShadow workspace v1 · PBKDF2-SHA256:600000 · AES-GCM-256",
);
const encode = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
const decode = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
export function validProfile(value: unknown): value is PersonalData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const keys = Object.keys(emptyData);
  return (
    Object.keys(value).length === keys.length &&
    keys.every(
      (k) =>
        Object.hasOwn(value, k) &&
        typeof (value as Record<string, unknown>)[k] === "string" &&
        String((value as Record<string, unknown>)[k]).length <= 4096,
    )
  );
}
export function validEncryptedRecord(
  value: unknown,
): value is EncryptedWorkspace {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return false;
    const v = value as EncryptedWorkspace;
    return (
      Object.keys(v).sort().join(",") ===
        "cipher,ciphertext,iterations,iv,kdf,salt,version" &&
      v.version === 1 &&
      v.kdf === "PBKDF2-SHA256" &&
      v.iterations === KDF_ITERATIONS &&
      v.cipher === "AES-GCM-256" &&
      typeof v.salt === "string" &&
      decode(v.salt).length === 16 &&
      typeof v.iv === "string" &&
      decode(v.iv).length === 12 &&
      typeof v.ciphertext === "string" &&
      v.ciphertext.length < 100000 &&
      decode(v.ciphertext).length >= 16
    );
  } catch {
    return false;
  }
}
async function keyFor(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (passphrase.length < 12 || passphrase.length > 1024)
    throw Error("Use a passphrase between 12 and 1024 characters.");
  const bytes = new TextEncoder().encode(passphrase);
  try {
    const material = await crypto.subtle.importKey(
      "raw",
      bytes,
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: KDF_ITERATIONS, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  } finally {
    bytes.fill(0);
  }
}
export async function encryptWorkspace(
  profile: PersonalData,
  passphrase: string,
): Promise<EncryptedWorkspace> {
  if (!validProfile(profile)) throw Error("Workspace cannot be saved.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(passphrase, salt);
  const bytes = new TextEncoder().encode(JSON.stringify(profile));
  try {
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: aad, tagLength: 128 },
      key,
      bytes,
    );
    return {
      version: 1,
      kdf: "PBKDF2-SHA256",
      iterations: KDF_ITERATIONS,
      cipher: "AES-GCM-256",
      salt: encode(salt),
      iv: encode(iv),
      ciphertext: encode(new Uint8Array(ciphertext)),
    };
  } finally {
    bytes.fill(0);
  }
}
export async function decryptWorkspace(
  record: unknown,
  passphrase: string,
): Promise<PersonalData> {
  try {
    if (!validEncryptedRecord(record)) throw Error("invalid");
    const key = await keyFor(passphrase, decode(record.salt));
    const bytes = new Uint8Array(
      await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: decode(record.iv),
          additionalData: aad,
          tagLength: 128,
        },
        key,
        decode(record.ciphertext),
      ),
    );
    try {
      const profile: unknown = JSON.parse(new TextDecoder().decode(bytes));
      if (!validProfile(profile)) throw Error("invalid");
      return profile;
    } finally {
      bytes.fill(0);
    }
  } catch {
    throw Error(
      "Unable to unlock workspace. Check your passphrase and saved record.",
    );
  }
}
