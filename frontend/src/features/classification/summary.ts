import type { ClassificationResult, ClassificationSummary } from "./types";
export function generateClassificationSummary(
  results: readonly ClassificationResult[],
): ClassificationSummary {
  const summary: ClassificationSummary = {
    total: 0,
    counts: {
      NON_SENSITIVE: 0,
      PERSONAL: 0,
      SENSITIVE: 0,
      CRITICAL: 0,
      UNKNOWN: 0,
    },
  };
  for (const result of results) {
    if (!result.isEmpty) {
      summary.total++;
      summary.counts[result.category]++;
    }
  }
  return summary;
}
