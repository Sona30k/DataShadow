export const categories = [
  "NON_SENSITIVE",
  "PERSONAL",
  "SENSITIVE",
  "CRITICAL",
  "UNKNOWN",
] as const;
export type Category = (typeof categories)[number];
export type Level = "L0" | "L1" | "L2" | "L3" | "UNKNOWN";
export type DetectionMethod =
  | "Field name"
  | "Value pattern"
  | "Combined detection"
  | "Unknown";
export type MaskKind =
  | "public"
  | "personal"
  | "email"
  | "identifier"
  | "financial"
  | "secret"
  | "hidden";
export const levels: Record<Category, Level> = {
  NON_SENSITIVE: "L0",
  PERSONAL: "L1",
  SENSITIVE: "L2",
  CRITICAL: "L3",
  UNKNOWN: "UNKNOWN",
};
export interface RuleMatch {
  id: string;
  category: Category;
  reason: string;
  mask: MaskKind;
}
export interface FieldRule extends RuleMatch {
  label: string;
  aliases: string[];
  numeric?: boolean;
}
export interface ClassificationResult {
  fieldKey: string;
  fieldLabel: string;
  category: Category;
  level: Level;
  reason: string;
  detectionMethod: DetectionMethod;
  matchedRuleIds: string[];
  maskedValue: string;
  isEmpty: boolean;
}
export interface ClassificationSummary {
  total: number;
  counts: Record<Category, number>;
}
