import assert from "node:assert/strict";
import { it } from "node:test";
import { auditFromDrawing } from "../pdf/audit-from-drawing";
import { auditToReport } from "../checklist";

function audit(...pages: string[][]) {
  const sheets = pages.map((strings, index) => ({
    name: String(index + 1), strings, geometry: [],
    texts: strings.map(value => ({ value, page: index + 1, kind: "text" as const })),
  }));
  return auditFromDrawing("notes.pdf", {
    format: "pdf", sheets, strings: pages.flat(), texts: sheets.flatMap(sheet => sheet.texts),
    geometry: [], entityCounts: {},
  });
}

for (const [id, note] of [
  ["part-r", "No stormwater provided"], ["part-t", "No fire escape"],
  ["part-o", "Lighting not provided"], ["part-s", "No wheelchair access"],
  ["part-k", "Boundary wall missing"], ["coverage", "Coverage exceeds limit"],
  ["site-area", "Site area missing"], ["window-schedule", "Window schedule omitted"],
]) {
  it("does not pass " + note, () => {
    const set = audit([note]);
    const row = [...set.failed, ...set.review ?? []].find(row => row.id === id);
    assert.equal(row?.evidence?.[0].quote, note);
    assert.ok(row?.adjust);
    assert.ok(!set.passed.some(row => row.id === id));
  });
}

it("keeps contradictory stormwater sources in review in either order", () => {
  const pages = [["Stormwater to soakpit"], ["Stormwater omitted"]];
  for (const order of [pages, [...pages].reverse()]) {
    const set = audit(...order);
    const row = set.review?.find(row => row.id === "part-r");
    assert.deepEqual(row?.evidence?.map(item => item.page), [1, 2]);
    assert.match(auditToReport(set), /Sheet 2 · Stormwater/);
  }
});

it("routes headings to review without manufacturing measurements", () => {
  const set = audit(["Stormwater", "Part T", "Lighting", "Site area", "Coverage", "Parking"]);
  for (const id of ["part-r", "part-t", "part-o", "site-area", "coverage", "parking"]) {
    assert.ok(set.review?.some(row => row.id === id), id);
  }
});

it("checks labelled parking counts in either order and gives the shortfall", () => {
  for (const note of ["Parking 2 provided 6 required", "Parking required 6 provided 2", "Parking 2 / 6"]) {
    const row = audit([note]).failed.find(row => row.id === "parking");
    assert.match(row?.adjust ?? "", /4 (more )?bays/);
  }
});

it("does not let one parking count conceal a conflicting sheet", () => {
  const row = audit(["Parking 6 / 6"], ["Parking 2 / 6"]).review?.find(row => row.id === "parking");
  assert.deepEqual(row?.evidence?.map(item => item.page), [1, 2]);
});

it("distinguishes an attached pack from an unrelated outstanding attachment", () => {
  const set = audit(["Engineering packs attached", "Attach owner consent"]);
  assert.ok(set.passed.some(row => row.id === "eng-packs"));
});

it("keeps separate clauses independent and preserves the original quote", () => {
  const line = "Engineering packs attached; owner consent to follow";
  assert.equal(audit([line]).passed.find(row => row.id === "eng-packs")?.evidence?.[0].quote, line);
});

it("holds conflicting measurements, including values on a single sheet", () => {
  const set = audit(["Site area 650 m²", "Site area 680 m²", "Lighting 4 W/m2", "Lighting 8 W/m2"]);
  for (const id of ["site-area", "part-o"]) {
    assert.equal(set.review?.find(row => row.id === id)?.evidence?.length, 2);
  }
});

it("does not let a measured schedule override an explicit withdrawal", () => {
  const set = audit(["Window schedule", "W1 1800 x 1200", "panes 900 x 1200, 900 x 1200"], ["Window schedule omitted"]);
  assert.ok(set.review?.some(row => row.id === "window-schedule"));
});

it("does not interpret non-lighting power density as a lighting check", () => {
  assert.ok(!audit(["Heating demand 15 W/m2"]).passed.some(row => row.id === "part-o"));
});

it("counts equal repeated parking notes once and keeps their sources", () => {
  const set = audit(["Parking 7 required 9 provided"], ["Parking 9 provided vs 7 required"]);
  assert.deepEqual(set.passed.find(row => row.id === "parking")?.evidence?.map(item => item.page), [1, 2]);
});
