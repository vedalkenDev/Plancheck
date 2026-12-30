import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { auditFromDrawing } from "../pdf/audit-from-drawing";
import type { DrawingExtract } from "../pdf/types";
import { parseWindowUnits } from "./fenestration";
import { readSheet } from "./sheet";
import { parsePanes } from "./windows";

type Placed = [value: string, x: number, y: number];

function sheet(items: Placed[]): DrawingExtract {
  const texts = items.map(([value, x, y]) => ({ kind: "text" as const, value, x, y }));
  const geometry = items.map(([value, x, y]) => ({ kind: "text" as const, p: { x, y }, height: 10, value }));
  const strings = items.map(([value]) => value);
  return {
    format: "pdf", texts, strings, geometry, entityCounts: { TEXT: texts.length },
    sheets: [{ name: "Sheet 1", geometry, texts, strings }], pageWidth: 1190, pageHeight: 842,
  };
}

const sizes = (blob: string) => parseWindowUnits(blob).map(({ widthM, heightM }) => [widthM, heightM]);

describe("folding doors and window walls wider than 4.5 m", () => {
  it("reads scheduled sizes in millimetres and metres", () => {
    assert.deepEqual(sizes("Ground W1 9402 x 2985 mm"), [[9.4, 2.99]]);
    assert.deepEqual(sizes("Ground W10 7.513m x 2.4m"), [[7.51, 2.4]]);
    assert.deepEqual(sizes("W14\n5000 x 2400"), [[5, 2.4]]);
    assert.equal(parsePanes("W14 fixed pane 5000 x 2400")[0]?.widthM, 5);
  });

  it("still rejects sizes no opening has", () => {
    assert.deepEqual(sizes("W1 94020 x 2985 mm"), []);
    assert.deepEqual(sizes("W1 200 x 200 mm"), []);
  });

  it("counts them in the storey percentage", () => {
    const audit = auditFromDrawing("wide.pdf", sheet([
      ["Occupancy H4 dwelling", 10, 800],
      ["Ground nett floor 100 m2", 10, 780],
      ["XA fenestration", 10, 760],
      ["Ground W1 9402 x 2985 mm", 10, 740],
      ["Ground W2 1500 x 1000 mm", 10, 720],
    ]));
    const xa = audit.failed.find((item) => item.id === "xa-fenestration");
    assert.match(xa?.detail ?? "", /29\.6%/);
  });

  // Sizes come first here, so the reader has only position to go on, not "W1" then its size.
  it("never swaps a wide size beside a plan tag for a smaller one further away", () => {
    const pair = readSheet(sheet([["9402 x 2985", 420, 400], ["900 x 600", 500, 400], ["BED", 700, 700], ["W1", 400, 400]]));
    assert.deepEqual(pair.windows, []);
    const singles = readSheet(sheet([["9402", 410, 400], ["2985", 425, 400], ["900", 500, 400], ["BED", 700, 700], ["W1", 400, 400]]));
    assert.deepEqual(singles.windows, []);
  });

  it("leaves a type unsized when any of its plan tags sits beside a wide size", () => {
    const { windows } = readSheet(sheet([
      ["9402 x 2985", 120, 100], ["900 x 600", 720, 700], ["BED", 1000, 100], ["W1", 100, 100], ["W1", 700, 700],
    ]));
    assert.deepEqual(windows, []);
  });

  it("still reads an ordinary size beside a plan tag", () => {
    const { windows } = readSheet(sheet([["1800 x 1200", 420, 400], ["9000 x 6000", 520, 400], ["BED", 700, 700], ["W1", 400, 400]]));
    assert.deepEqual(windows.map(({ widthM, heightM }) => [widthM, heightM]), [[1.8, 1.2]]);
  });
});
