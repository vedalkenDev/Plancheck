---
name: verify-part-m
description: Run bounded exhaustive verification when changing PDF stair notes, Part M flight grouping, measurement limits, or audit result routing in Plancheck.
---

A Part M pass requires every named flight to have both dimensions within the engine's limits. A missing or failing flight hidden by a passing neighbour could give a designer false confidence.

From the repository root with dependencies installed via `npm ci`, run

```sh
node --import tsx .agents/skills/verify-part-m/check.mts
```

Use Node 26.14.0 and the lockfile's tsx 4.23.13 to reproduce the baseline. The checker exhausts the finite input domain against the actual TypeScript audit in about three seconds. Expect 13,072 audits and exit 0.

## Contract and bounds

Each named flight A through C has a riser absent or 199/200/201 mm and a going absent or 249/250/251 mm. Both absent means fail. Exactly one absent means review. Complete flights pass only for riser ≤ 200 and going ≥ 250. These are engine expectations, not a certification of building regulations.

Enumerate every ordered sequence of one to three flights with repetition. For multiple flights use one joined line, separate lines on one sheet, and one sheet per flight. This gives 16 + 3 × (256 + 4096) audits. Check each observation status in order and exactly one Part M row in the correct bucket, with failure taking precedence over review and review over pass.

Start at extracted text. Exclude PDF decoding, OCR, geometry, alternative wording or units, other measurements and layouts, unnamed flights, other rules and report rendering.

## Diagnose and maintain

Read the first failure's pages as sheets containing text lines. Compare the expected target and statuses to the observed rows. Trace the notes through the functions below. Confirm that the input represents valid extracted text and the expected statuses match the intended requirements. Report a product discrepancy with the failing pages. Do not relax the oracle to obtain a pass. For an intentional contract change, revise the independent expectations and bounds, recalculate the count, and rerun.

Coverage at base commit `e9a6d52e18eb22af8e74dc09609676b8125641a9` includes uncommitted PDF changes. The exact verified working files are recorded in `coverage.sha256`. Run `sha256sum -c .agents/skills/verify-part-m/coverage.sha256` to detect drift.

- `src/lib/pdf/audit-from-drawing.ts` — auditFromDrawing builds sheet sources and returns result buckets.
- `src/lib/sans/stairs.ts` — readStairNotes, readLine, tokenize and toMm parse the named notes.
- `src/lib/sans/rules.ts` — stairReadings groups flights, checkStair classifies each, partMStairs combines results and evaluateRules routes rows.

In a scratch copy, change the riser comparison in checkStair from > to >=. The checker must reject Stair A with a 200 mm riser and 250 mm going. Discard the scratch copy and rerun unchanged. Refresh the hashes and advance the sync commit only after checking that the verification still describes the covered code at the new commit.
