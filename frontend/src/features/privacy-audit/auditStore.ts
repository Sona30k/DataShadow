import { useSyncExternalStore } from "react";
// Closed metadata vocabulary: never accept arbitrary reasons, values or request bodies.
const labels = {
  classified: "Sensitive data classified",
  localSelected: "Local execution selected",
  localCompleted: "Local computation completed",
  remoteSelected: "Remote execution selected",
  transformed: "Data transformed",
  approved: "Payload approved",
  permitted: "Transmission permitted",
  blocked: "Transmission blocked",
  remoteCompleted: "Remote computation completed",
  reconstructed: "Personalized result reconstructed",
  cancelled: "Execution cancelled",
  lost: "Connection lost",
  restored: "Connection restored",
  unavailable: "Backend unavailable",
  healthFailed: "Health check failure",
  deferred: "Remote task deferred",
  reviewed: "Deferred task reviewed",
  deferredCompleted: "Deferred task executed",
  deferredCancelled: "Deferred task cancelled",
} as const;
export type AuditKind = keyof typeof labels;
export type AuditGroup =
  | "local"
  | "remote"
  | "hybrid"
  | "blocked"
  | "transformations"
  | "connectivity"
  | "classification";
const tasks = [
  "monthlySavings",
  "savingsRate",
  "expenseRatio",
  "annualIncome",
  "annualSavings",
  "financialSummary",
  "savings_benchmark",
  "expense_benchmark",
  "occupation_benchmark",
  "regional_benchmark",
  "income_band_benchmark",
  "age_group_benchmark",
  "personal_savings",
  "personal_expenses",
  "personal_income",
  "personal_age",
];
const fields = [
  "fullName",
  "email",
  "phone",
  "age",
  "monthlyIncome",
  "monthlyExpenses",
  "occupation",
  "city",
  "accountReference",
  "income_band",
  "age_group",
  "occupation_category",
  "region_category",
];
const categories = [
  "NON_SENSITIVE",
  "PERSONAL",
  "SENSITIVE",
  "CRITICAL",
  "UNKNOWN",
];
export interface AuditMeta {
  taskId?: string;
  location?: "LOCAL" | "REMOTE" | "HYBRID";
  fields?: string[];
  categories?: string[];
  transformation?: string;
  policy?: string;
  guard?: "permitted" | "blocked";
  datasetVersion?: string;
  durationMs?: number;
  bytes?: number;
  excluded?: number;
  transformed?: number;
  approved?: boolean;
}
export interface AuditEvent extends AuditMeta {
  id: string;
  timestamp: string;
  kind: AuditKind;
  label: string;
  group: AuditGroup;
}
const initial = () => ({
  events: [] as AuditEvent[],
  local: 0,
  remoteInitiated: 0,
  remoteCompleted: 0,
  hybrid: 0,
  blocked: 0,
  approved: 0,
  bytes: 0,
  excluded: 0,
  transformed: 0,
});
let state = initial(),
  epoch = 0;
const listeners = new Set<() => void>();
const groupFor = (k: AuditKind): AuditGroup =>
  k === "blocked"
    ? "blocked"
    : k === "reconstructed"
      ? "hybrid"
      : k.startsWith("local")
        ? "local"
        : k === "transformed"
          ? "transformations"
          : k === "classified"
            ? "classification"
            : [
                  "lost",
                  "restored",
                  "unavailable",
                  "healthFailed",
                  "deferred",
                  "reviewed",
                  "deferredCompleted",
                  "deferredCancelled",
                ].includes(k)
              ? "connectivity"
              : "remote";
export const auditStore = {
  getSnapshot: () => state,
  epoch: () => epoch,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  clear: () => {
    epoch++;
    state = initial();
    listeners.forEach((fn) => fn());
  },
  record(kind: AuditKind, meta: AuditMeta = {}, generation = epoch) {
    if (generation !== epoch || !Object.hasOwn(labels, kind)) return;
    const clean: AuditMeta = {};
    if (tasks.includes(meta.taskId ?? "")) clean.taskId = meta.taskId;
    if (["LOCAL", "REMOTE", "HYBRID"].includes(meta.location ?? ""))
      clean.location = meta.location;
    if (meta.fields)
      clean.fields = [
        ...new Set(meta.fields.filter((f) => fields.includes(f))),
      ];
    if (meta.categories)
      clean.categories = [
        ...new Set(meta.categories.filter((c) => categories.includes(c))),
      ];
    if (
      [
        "age_group",
        "income_band",
        "occupation_group",
        "field_exclusion",
      ].includes(meta.transformation ?? "")
    )
      clean.transformation = meta.transformation;
    if (meta.policy === "6.0.0") clean.policy = meta.policy;
    if (["permitted", "blocked"].includes(meta.guard ?? ""))
      clean.guard = meta.guard;
    if (["1.0.0", "2.0.0"].includes(meta.datasetVersion ?? ""))
      clean.datasetVersion = meta.datasetVersion;
    for (const key of [
      "durationMs",
      "bytes",
      "excluded",
      "transformed",
    ] as const)
      if (
        typeof meta[key] === "number" &&
        Number.isFinite(meta[key]) &&
        meta[key]! >= 0
      )
        clean[key] = meta[key];
    if (meta.approved === true) clean.approved = true;
    const event: AuditEvent = {
      ...clean,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      kind,
      label: labels[kind],
      group: groupFor(kind),
    };
    state = {
      ...state,
      events: [event, ...state.events].slice(0, 300),
      local: state.local + Number(kind === "localCompleted"),
      remoteInitiated: state.remoteInitiated + Number(kind === "permitted"),
      remoteCompleted:
        state.remoteCompleted + Number(kind === "remoteCompleted"),
      hybrid: state.hybrid + Number(kind === "reconstructed"),
      blocked: state.blocked + Number(kind === "blocked"),
      approved:
        state.approved +
        Number(kind === "permitted" && clean.approved === true),
      bytes: state.bytes + (kind === "permitted" ? (clean.bytes ?? 0) : 0),
      excluded:
        state.excluded + (kind === "transformed" ? (clean.excluded ?? 0) : 0),
      transformed:
        state.transformed +
        (kind === "transformed" ? (clean.transformed ?? 0) : 0),
    };
    listeners.forEach((fn) => fn());
  },
};
export const useAudit = () =>
  useSyncExternalStore(auditStore.subscribe, auditStore.getSnapshot);
export const sanitizedReport = () => ({
  format: "DataShadow sanitized session audit v1",
  generatedAt: new Date().toISOString(),
  scope:
    "Application events since Clear Audit or reload; latest 300 events, cumulative counters. No request bodies or personal values.",
  ...state,
});
