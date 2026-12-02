import { levels } from "../types";
import type { Category } from "../types";
export function ClassificationBadge({ category }: { category: Category }) {
  return (
    <span className={`classification-badge category-${category.toLowerCase()}`}>
      {category === "UNKNOWN"
        ? "UNKNOWN"
        : `${levels[category]} · ${category.replace("_", " ")}`}
    </span>
  );
}
