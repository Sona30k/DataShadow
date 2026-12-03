import { taskRegistry } from "./taskRegistry";
import type {
  ComputationError,
  ComputationInput,
  TaskId,
  ValidatedInput,
} from "./types";
// Reserve headroom for the annual ×12 projection. Other results are range-checked too.
export const MAX_MINOR_UNITS = Math.floor(Number.MAX_SAFE_INTEGER / 12);
export function parseAmount(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  const text = String(value).trim();
  if (text.length > 40 || !/^\d+(?:\.\d+)?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const minor =
    BigInt(whole) * 100n +
    BigInt((fraction + "00").slice(0, 2)) +
    (Number(fraction[2] || "0") >= 5 ? 1n : 0n);
  if (minor > BigInt(MAX_MINOR_UNITS)) return null;
  return Number(minor);
}
export function extractRequiredFields(
  taskId: TaskId,
  profile: object,
): ComputationInput {
  const source = profile as Record<string, unknown>;
  return Object.fromEntries(
    taskRegistry[taskId].requiredFields.map((field) => [field, source[field]]),
  );
}
export function validateInput(
  taskId: TaskId,
  input: ComputationInput,
):
  | { ok: true; input: ValidatedInput }
  | { ok: false; error: ComputationError } {
  const validated: ValidatedInput = {};
  const invalid = taskRegistry[taskId].requiredFields.filter((field) => {
    const amount = parseAmount(input[field]);
    if (amount === null) return true;
    validated[field] = amount;
    return false;
  });
  return invalid.length
    ? {
        ok: false,
        error: {
          code: "VALIDATION",
          message:
            "Required amounts must be non-negative finite decimals within the supported range. Use digits and an optional decimal point.",
          fields: invalid,
        },
      }
    : { ok: true, input: validated };
}
export function isValidatedInput(
  taskId: TaskId,
  input: unknown,
): input is ValidatedInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const entries = Object.entries(input);
  const fields = taskRegistry[taskId].requiredFields;
  return (
    entries.length === fields.length &&
    fields.every((field) => Object.hasOwn(input, field)) &&
    entries.every(
      ([key, value]) =>
        fields.includes(key as (typeof fields)[number]) &&
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0 &&
        value <= MAX_MINOR_UNITS,
    )
  );
}
