import { findFieldRule } from "./rules";
import { detectPatterns } from "./patterns";
import { maskSensitiveValue } from "./masking";
import { levels } from "./types";
import type { Category, ClassificationResult, RuleMatch } from "./types";
const rank: Record<Category, number> = {
  NON_SENSITIVE: 0,
  PERSONAL: 1,
  SENSITIVE: 2,
  CRITICAL: 3,
  UNKNOWN: -1,
};
export function classifyField(
  fieldName: string,
  value: unknown,
): ClassificationResult {
  const field = findFieldRule(fieldName);
  const isEmpty = value == null || (typeof value === "string" && !value.trim());
  const scalar =
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value));
  const patterns =
    !isEmpty && scalar ? detectPatterns(String(value).trim(), field) : [];
  const matches: RuleMatch[] = isEmpty
    ? []
    : [...(field ? [field] : []), ...patterns];
  const winner = matches.reduce<RuleMatch | undefined>(
    (best, next) =>
      !best || rank[next.category] > rank[best.category] ? next : best,
    undefined,
  );
  // Complex values cannot be interpreted safely. Retain a known restrictive field policy.
  const category =
    !isEmpty && !scalar && (!field || field.category === "NON_SENSITIVE")
      ? "UNKNOWN"
      : (winner?.category ?? "UNKNOWN");
  const reason = isEmpty
    ? "Empty field; excluded from populated counts."
    : !scalar
      ? "Unsupported or ambiguous value; any known restrictive field policy is retained."
      : matches.length
        ? matches.map((match) => match.reason).join(" ")
        : "Unrecognized or ambiguous information requires further classification before future transmission.";
  return {
    fieldKey: fieldName,
    fieldLabel: fieldName
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]/g, " ")
      .replace(/^./, (char) => char.toUpperCase()),
    category,
    level: levels[category],
    reason,
    detectionMethod:
      isEmpty || !matches.length
        ? "Unknown"
        : field && patterns.length
          ? "Combined detection"
          : field
            ? "Field name"
            : "Value pattern",
    matchedRuleIds: matches.map((match) => match.id),
    isEmpty,
    maskedValue: maskSensitiveValue(value, {
      category,
      mask: field?.mask === "secret" ? "secret" : winner?.mask,
    }),
  };
}
export function classifyDataset(data: object): ClassificationResult[] {
  return Object.entries(data)
    .map(([key, value]) => classifyField(key, value))
    .filter((result) => !result.isEmpty);
}
