import assert from "node:assert/strict";
import { it } from "node:test";
import { extractText } from "unpdf";
import type { AuditSample, FailedCheck } from "@/data/types";
import { compare, restoreProgress, type Snapshot } from "./revisions";
import { auditPdf } from "./pdf/report";

function failure(id: string): FailedCheck {
  return { id, part: "M", check: id, status: "fail", detail: "220 mm riser", adjust: "Amend the stair" };
}
function snapshot(rows: Partial<AuditSample>, sheets = 2): Snapshot {
  return {
    sheets,
    audit: {
      id: "test", slug: "test", fileStem: "plan", label: "A.pdf", project: "House",
      address: "Main Road", erf: null, occupancy: "H4", occupancyNote: "Dwelling",
      verdict: "Changes needed", failed: [], passed: [], ...rows,
    },
  };
}

it("distinguishes a moved note from a revised measurement, a fresh failure and an explicit pass", () => {
  const old = snapshot({ failed: [
    { ...failure("moved"), evidence: [{ quote: "Stair", page: 1 }] },
    failure("changed"), failure("fixed"),
  ] });
  const next = snapshot({ failed: [
    { ...failure("moved"), evidence: [{ quote: "Stair", page: 2 }] },
    { ...failure("changed"), detail: "210 mm riser" }, failure("new"),
  ], passed: [{ ...failure("fixed"), detail: "170 mm riser", status: "pass" }] });
  assert.deepEqual(compare(old, next).changes.map(row => [row.after?.id, row.kind]), [
    ["moved", "Remaining"], ["changed", "Changed"], ["fixed", "Resolved"], ["new", "New"],
  ]);
});

it("never resolves a lost flight, omitted sheet, unreadable page, skipped rule or review", () => {
  const row = { ...failure("stairs"), observations: [{ label: "Upper" }, { label: "Lower" }] };
  const old = snapshot({ failed: [row] });
  const pass = { ...row, status: "pass" as const };
  for (const next of [
    snapshot({ passed: [{ ...pass, observations: [{ label: "Upper" }] }] }),
    snapshot({ passed: [pass] }, 1),
    snapshot({ passed: [pass], review: [{ ...failure("ocr-2"), status: "review" }] }),
    snapshot({}),
    snapshot({ review: [{ ...row, status: "review" }] }),
  ]) assert.equal(compare(old, next).changes[0].kind, "Uncertain");
});

it("restores only unchanged failures, even if a reused rule ID was ticked", () => {
  const old = snapshot({ failed: [failure("a"), failure("b"), failure("c")] });
  const next = snapshot({ failed: [failure("a"), { ...failure("b"), adjust: "New action" }] });
  assert.deepEqual(restoreProgress(old.audit, next.audit, { a: true, b: true, c: true }), { a: true });
});

it("paginates long evidence and preserves the last action, revision and review status", async () => {
  const old = snapshot({ failed: [failure("a")] });
  const current = snapshot({
    failed: [
      { ...failure("a"), evidence: [{ page: 2, quote: "Ø 25 mm • 15 m² ".repeat(450) }] },
      { ...failure("b"), adjust: "Verify upper landing" },
    ],
    warnings: ["Check original sheet"],
  });
  const bytes = await auditPdf(current.audit, { b: true }, compare(old, current));
  const { text, totalPages } = await extractText(bytes);
  assert.ok(totalPages > 1);
  text.forEach((page, i) => assert.ok(page.includes(`Page ${i + 1} of ${totalPages}`)));
  assert.match(text[0], /Check original sheet/);
  assert.match(text[0], /Previous PDF • A.pdf/);
  assert.match(text.join(" "), /15 m²/);
  assert.match(text.at(-1)!, /Marked done • Verify upper landing/);
});
