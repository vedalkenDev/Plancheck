import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { auditFromDrawing } from "./audit-from-drawing";
import { extractPdf } from "./extract";
import { occupancyFromText } from "../sans/occupancy";

async function load(name: string) {
  const extract = await extractPdf(name, readFileSync(`fixtures/samples/${name}`));
  return auditFromDrawing(name, extract);
}

describe("occupancy from drawing", () => {
  it("does not treat regulation A20 as an occupancy class", () => {
    assert.equal(occupancyFromText("Form 1 Regulation A20").code, "—");
  });

  it("reads H4 dwelling and G1 medical offices from labels", () => {
    assert.equal(occupancyFromText("Occupancy H4 dwelling").code, "H4");
    assert.equal(occupancyFromText("Occupancy H4 dwelling").note, "dwelling");
    assert.equal(
      occupancyFromText("Occupancy G1 medical offices").note,
      "medical offices",
    );
  });
});

describe("Marine Drive PDF", async () => {
  const audit = await load("marine-drive.pdf");

  it("reads H4 dwelling from the drawing, not A20", () => {
    assert.equal(audit.format, "pdf");
    assert.equal(audit.occupancy, "H4");
    assert.equal(audit.occupancyNote, "dwelling");
    assert.match(audit.address, /69 Marine Drive/);
    assert.ok(!audit.passed.some((row) => row.detail.includes("A20")));
  });

  it("fails XA with 15% rule and numeric glazing cuts", () => {
    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.ok(xa);
    assert.match(xa.detail, /16\.9%/);
    assert.match(xa.detail, /17\.1%/);
    assert.match(xa.adjust, /7\.05 m²/);
    assert.match(xa.adjust, /7\.71 m²/);
    assert.match(xa.adjust, /SANS 204/);
  });

  it("fails pool enclosure, signatures, and engineering packs", () => {
    const failed = audit.failed.map((row) => row.id);
    assert.deepEqual(
      failed.filter((id) =>
        ["part-d", "signatures", "eng-packs", "xa-fenestration"].includes(id),
      ).sort(),
      ["eng-packs", "part-d", "signatures", "xa-fenestration"].sort(),
    );
    const pool = audit.failed.find((row) => row.id === "part-d");
    assert.match(pool?.adjust ?? "", /1\.2 m/);
    assert.match(pool?.adjust ?? "", /100 mm/);
  });

  it("passes coverage, parking, stairs, soakpit, lighting, and window types", () => {
    const passed = audit.passed.map((row) => row.id);
    assert.ok(passed.includes("parking"));
    assert.ok(passed.includes("coverage"));
    assert.ok(passed.includes("part-m"));
    assert.ok(passed.includes("part-r"));
    assert.ok(passed.includes("part-o"));
    assert.ok(passed.includes("window-schedule"));
    const windows = audit.passed.find((row) => row.id === "window-schedule");
    assert.match(windows?.detail ?? "", /W1/);
    const stairs = audit.passed.find((row) => row.id === "part-m");
    assert.equal(stairs?.detail, "170 mm riser, 250 mm going");
    assert.equal(stairs?.how, "measured");
    assert.equal(stairs?.clause, "SANS 10400-M");
    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.equal(xa?.how, "notes");
    assert.equal(xa?.clause, "SANS 10400-XA 4.4.4");
  });
});

describe("Hartley PDF", async () => {
  const audit = await load("hartley-test2.pdf");

  it("classifies G1 medical offices from the drawing", () => {
    assert.equal(audit.occupancy, "G1");
    assert.equal(audit.occupancyNote, "medical offices");
  });

  it("fails the ground-truth Hartley set", () => {
    const failed = audit.failed.map((row) => row.id).sort();
    assert.deepEqual(failed, [
      "address",
      "eng-packs",
      "part-m",
      "part-r",
      "part-t",
      "signatures",
      "titleblocks",
      "xa-fenestration",
    ]);
    const address = audit.failed.find((row) => row.id === "address");
    assert.match(address?.detail ?? "", /130 vs 132/);
  });
});
