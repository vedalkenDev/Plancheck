import type { AuditSample, Check, FailedCheck, PassedCheck, ReviewCheck } from "@/data/types";

type Result = PassedCheck | FailedCheck | ReviewCheck;
export type Snapshot = { audit: AuditSample; sheets: number };
export const categories = ["New", "Remaining", "Changed", "Resolved", "Uncertain"] as const;
export type Difference = {
  kind: typeof categories[number];
  before?: Result;
  after?: Result;
};
export type Comparison = { previous: string; changes: Difference[] };

function results(audit: AuditSample) {
  return new Map([...audit.failed, ...(audit.review ?? []), ...audit.passed].map(row => [row.id, row]));
}

function coverageLost(before: Check, after: Check) {
  const labels = after.observations?.map(item => item.label) ?? [];
  for (const item of before.observations ?? []) {
    const index = labels.indexOf(item.label);
    if (index < 0) return true;
    labels.splice(index, 1);
  }
  return Boolean(before.evidence?.length && !after.evidence?.length);
}

function finding(row: Result) {
  const quotes = (item: Pick<Check, "evidence">) => item.evidence?.map(e => e.quote).sort() ?? [];
  return JSON.stringify([
    row.status, row.detail, row.clause, row.how, row.status !== "pass" && row.adjust,
    quotes(row),
    row.observations?.map(item => [
      item.label, item.status, item.printed, item.calculated, quotes(item),
    ]),
  ]);
}

export function compare(previous: Snapshot, current: Snapshot): Comparison {
  const old = results(previous.audit);
  const next = results(current.audit);
  const changes: Difference[] = [];
  const incomplete = current.sheets < previous.sheets ||
    current.audit.review?.some(row => row.id.startsWith("ocr-") || row.id === "readable-text");
  for (const id of new Set([...old.keys(), ...next.keys()])) {
    const before = old.get(id);
    const after = next.get(id);
    if ((!before || before.status === "pass") && (!after || after.status === "pass")) continue;
    let kind: Difference["kind"];
    if (!after || after.status === "review") kind = "Uncertain";
    else if (after.status === "pass" && before) {
      kind = incomplete || coverageLost(before, after) ? "Uncertain" : "Resolved";
    } else if (!before || before.status === "pass") kind = "New";
    else kind = finding(before) === finding(after) ? "Remaining" : "Changed";
    changes.push({ kind, before, after });
  }
  return { previous: previous.audit.label, changes };
}

export function summary({ changes }: Comparison) {
  return categories.map(kind => `${kind} ${changes.filter(change => change.kind === kind).length}`);
}

// Only restore ticks for the exact failures saved against this version.
export function restoreProgress(saved: AuditSample, audit: AuditSample, done: Record<string, boolean>) {
  const previous = results(saved);
  return Object.fromEntries(audit.failed
    .filter(row => done[row.id] && JSON.stringify(previous.get(row.id)) === JSON.stringify(row))
    .map(row => [row.id, true]));
}
