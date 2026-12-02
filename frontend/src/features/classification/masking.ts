import type { Category, MaskKind } from "./types";
// Display only: neither encryption nor anonymization. Never return short secrets verbatim.
export function maskSensitiveValue(
  value: unknown,
  classification: { category: Category; mask?: MaskKind },
): string {
  if (value == null || (typeof value === "string" && !value.trim()))
    return "Not entered";
  if (!["string", "number", "boolean"].includes(typeof value))
    return "Hidden value";
  const text = String(value).trim();
  if (classification.mask === "secret") return "********";
  if (classification.category === "UNKNOWN") return "Hidden unclassified value";
  if (classification.mask === "financial") return "Hidden financial value";
  if (classification.category === "NON_SENSITIVE") return text;
  if (
    classification.mask === "email" &&
    classification.category === "PERSONAL"
  ) {
    const match = /^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(text);
    if (match)
      return `${match[1].length > 1 ? match[1][0] : ""}***@${match[2]}`;
  }
  if (classification.mask === "identifier" && text.length > 8)
    return `******${text.slice(-4)}`;
  if (classification.mask === "personal" && text.length > 2)
    return `${text[0]}***`;
  return "********";
}
