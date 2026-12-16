import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { degrees, PDFArray, PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { extractText } from "unpdf";
import { auditToReport, sourcePages } from "../checklist";
import { auditFromDrawing } from "./audit-from-drawing";
import { extractPdf } from "./extract";
import { stampPdf } from "./stamp";

async function sample(name: string) {
  const bytes = readFileSync(`fixtures/samples/${name}.pdf`);
  const drawing = await extractPdf(name, bytes);
  return { audit: auditFromDrawing(name, drawing), bytes, drawing };
}

describe("Courtyard house", async () => {
  const { audit, bytes, drawing } = await sample("courtyard-set");

  it("keeps identical text on different sheets and maps the displayed region", () => {
    const address = audit.passed.find((row) => row.id === "address");
    assert.deepEqual(address?.evidence?.map((item) => item.page), [1, 2]);
    const region = address?.evidence?.[0].region;
    assert.ok(region);
    assert.ok(Math.abs(region.left - 48 / 842) < 0.001);
    assert.ok(Math.abs(region.top - (595 - 500 - 11) / 595) < 0.001);
    assert.ok(region.width > 0 && region.height > 0);
    assert.equal(address?.evidence?.[0].source, "vector");
  });

  it("identifies the failing flight and window separately", () => {
    const stairs = audit.failed.find((row) => row.id === "part-m");
    assert.ok(stairs);
    assert.deepEqual(stairs.observations?.map((item) => [item.label, item.status, item.evidence?.[0].page]),
      [["Stair A", "pass", 1], ["Stair B", "fail", 2]]);
    assert.deepEqual(sourcePages(stairs), [2]);
    const windows = audit.failed.find((row) => row.id === "window-schedule");
    assert.deepEqual(windows?.observations?.map((item) => [item.label, item.status]),
      [["Ground W1", "pass"], ["Ground W2", "fail"]]);
    assert.match(windows?.detail ?? "", /^W2 overall/);
  });

  it("shows the printed claim and the calculation with its inputs in the checklist", () => {
    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.ok(xa);
    assert.deepEqual(sourcePages(xa), [1, 2]);
    assert.equal(xa.observations?.[0].printed, "10%");
    assert.match(xa.observations?.[0].calculated ?? "", /18 m² ÷ 100 m² × 100 = 18%/);
    assert.ok(xa.evidence?.some((item) => item.page === 1 && item.quote.includes("nett floor")));
    const report = auditToReport(audit);
    assert.match(report, /Printed 10%/);
    assert.match(report, /Calculated W1/);
    assert.match(report, /Sheet 2 · Stair B/);
  });

  it("places the annotation on the relevant sheet and leaves the passing sheet alone", async () => {
    const row = audit.failed.find((item) => item.id === "part-m");
    assert.ok(row);
    const stamped = await stampPdf(bytes, { ...audit, failed: [{ ...row, detail: "Flight B", adjust: "Check going" }] }, drawing);
    const { text } = await extractText(stamped);
    assert.doesNotMatch(text[0], /Flight B/);
    assert.match(text[1], /Flight B/);
  });

  it("converts vector coordinates using the rotated page viewport", async () => {
    const doc = await PDFDocument.load(bytes);
    doc.getPage(0).setRotation(degrees(90));
    const rotated = await extractPdf("rotated.pdf", await doc.save());
    const region = rotated.sheets[0].texts.find((text) => text.value === "18 Court Road")?.region;
    assert.ok(region);
    assert.ok(Math.abs(region.top - 48 / 842) < 0.001);
    assert.ok(Math.abs(region.left - 500 / 595) < 0.001);
  });
});

it("holds both inconsistent office schedules for review without summing them", async () => {
  const { audit } = await sample("revision-set");
  for (const id of ["window-schedule", "xa-fenestration"]) {
    const row = audit.review?.find((item) => item.id === id);
    assert.ok(row);
    assert.match(row.detail, /W3/);
    assert.deepEqual(sourcePages(row), [1, 2]);
    assert.ok(!row.observations?.some((item) => item.calculated));
    assert.ok(!audit.passed.some((item) => item.id === id));
  }
});

it("keeps sparse vector notes once per location and exports both sides of a conflict", async () => {
  const doc = await PDFDocument.create();
  for (const line of ["Stormwater to soakpit", "Stormwater omitted"]) {
    const page = doc.addPage([600, 400]);
    page.drawText(line, { x: 40, y: 300, size: 18 });
    page.drawText("Stair A 170mm riser 250mm going", { x: 40, y: 250, size: 18 });
  }
  const bytes = await doc.save();
  const drawing = await extractPdf("sparse.pdf", bytes);
  const audit = auditFromDrawing("sparse.pdf", drawing);
  const stamped = await stampPdf(bytes, audit, drawing);
  const notes = (await extractText(stamped.slice())).text.slice(2).join(" ");
  assert.equal(audit.passed.find(row => row.id === "part-m")?.observations?.length, 2);
  assert.match(notes, /Sheet 1 · Stormwater to soakpit/);
  assert.match(notes, /Sheet 2 · Stormwater omitted/);
  const pdf = await PDFDocument.load(stamped);
  const pages = pdf.getPages();
  const targets = pages.slice(2).flatMap(page => page.node.Annots()?.asArray().flatMap(ref => {
    const annotation = pdf.context.lookup(ref, PDFDict);
    const dest = annotation.lookupMaybe(PDFName.of("Dest"), PDFArray);
    return dest ? [dest.get(0)] : [];
  }) ?? []);
  for (const page of pages.slice(0, 2)) assert.ok(targets.includes(page.ref));
});

it("surfaces low-confidence OCR with its original location in review and the report", () => {
  const texts = [61, 96].map((confidence, i) => ({
    kind: "text" as const, page: 1, source: "ocr" as const, confidence,
    value: ["Site area 360 m2", "Proposed dwelling"][i],
  }));
  const sheet = { name: "Plan", texts, geometry: [], strings: texts.map(item => item.value) };
  const audit = auditFromDrawing("scan.pdf", { ...sheet, format: "pdf", ocr: true, sheets: [sheet], entityCounts: {} });
  const review = audit.review?.find(row => row.id === "site-area");
  assert.equal(review?.evidence?.[0].confidence, 61);
  assert.ok(!audit.passed.some(row => row.id === "site-area"));
  assert.match(auditToReport(audit), /Sheet 1 · OCR 61% · Site area/);
});
