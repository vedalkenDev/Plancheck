import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { extractText } from "unpdf";
import { PDFDocument } from "pdf-lib";
import { auditFromDrawing } from "./audit-from-drawing";
import { geometryBounds } from "./geometry";
import { extractPdf, nameSheet, type ExtractProgress } from "./extract";
import {
  marineDriveGlyphPdf,
  marineDriveNotesPdf,
  marineDriveRasterPdf,
  marineDriveSetPdf,
  measuredWindowNotesPdf,
  thinFloorplanPdf,
  windowPaneNotesPdf,
} from "./fixture";
import { stampPdf } from "./stamp";
import { reconstructPdfLines } from "./text";

function loadSample(name: string) {
  const bytes = readFileSync(`fixtures/samples/${name}`);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

describe("pdf council set", () => {
  it("runs the Marine Drive checks from a plotted notes PDF and writes an editable stamp", async () => {
    const bytes = await marineDriveNotesPdf();

    const extract = await extractPdf("marine-drive-notes.pdf", bytes);
    assert.equal(extract.format, "pdf");
    assert.ok(extract.strings.some((line) => /Occupancy H4 dwelling/i.test(line)));
    assert.ok(extract.geometry.some((entity) => entity.kind === "polyline"));

    const audit = auditFromDrawing("marine-drive-notes.pdf", extract);
    assert.equal(audit.format, "pdf");
    assert.equal(audit.occupancy, "H4");
    assert.equal(audit.occupancyNote, "dwelling");
    assert.match(audit.address, /69 Marine Drive/);

    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.ok(xa);
    assert.match(xa.detail, /16\.9%/);
    assert.match(xa.detail, /17\.1%/);
    assert.match(xa.adjust, /7\.05 m²/);
    assert.match(xa.adjust, /7\.71 m²/);

    const failed = audit.failed.map((row) => row.id);
    assert.ok(failed.includes("part-d"));
    assert.ok(failed.includes("signatures"));
    assert.ok(failed.includes("eng-packs"));
    assert.ok(audit.passed.map((row) => row.id).includes("window-schedule"));
    const stairs = audit.passed.find((row) => row.id === "part-m");
    assert.equal(stairs?.detail, "170 mm riser, 250 mm going");

    const stamped = await stampPdf(bytes, audit, extract);
    const annotated = await PDFDocument.load(stamped);
    assert.ok(annotated.getPageCount() >= 1);

    const placed = await extractPdf("marine-drive-notes-stamped.pdf", stamped);
    assert.ok(placed.strings.some((line) => /PLANCHECK/i.test(line)));
    const label = placed.geometry.find(
      (entity) => entity.kind === "text" && /PLANCHECK/i.test(entity.value),
    );
    assert.ok(label && label.kind === "text");
    const onRect =
      label.p.x >= 510 && label.p.x <= 790 && label.p.y >= 70 && label.p.y <= 510;
    assert.equal(onRect, false);

    if (annotated.getPageCount() > 1) {
      const field = annotated.getForm().getTextField("plancheck.fail.xa-fenestration");
      assert.match(field.getText() ?? "", /SANS 204/);
    }
  });

  it("reassembles glyph-split CAD plot text into the Marine Drive notes", async () => {
    const bytes = await marineDriveGlyphPdf();
    const extract = await extractPdf("marine-drive-glyphs.pdf", bytes);
    assert.ok(extract.strings.some((line) => /Occupancy H4 dwelling/i.test(line)));
    assert.equal(
      extract.strings.some((line) => line === "O"),
      false,
    );

    const audit = auditFromDrawing("marine-drive-glyphs.pdf", extract);
    assert.equal(audit.occupancy, "H4");
    assert.match(audit.address, /69 Marine Drive/);
    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.ok(xa);
    assert.match(xa.detail, /16\.9%/);
    assert.match(xa.adjust, /7\.05 m²/);
  });

  it("reads room labels and wall geometry from a public villa floor-plan PDF", async () => {
    const bytes = loadSample("747-villa.pdf");
    const extract = await extractPdf("747-villa.pdf", bytes);
    assert.ok(extract.strings.includes("GALLERY"));
    assert.ok(extract.strings.includes("KITCHEN"));
    assert.ok(extract.strings.includes("BED ROOM 1"));
    assert.ok(extract.geometry.some((entity) => entity.kind === "polyline"));
    assert.ok((extract.entityCounts.POLYLINE ?? 0) > 20);

    const audit = auditFromDrawing("747-villa.pdf", extract);
    assert.equal(audit.failed.some((row) => row.id === "readable-text"), false);
    assert.ok(extract.pageWidth && extract.pageWidth > 200);
    assert.ok(extract.pageHeight && extract.pageHeight > 200);
  });

  it("stamps villa notes into empty paper instead of covering the plan", async () => {
    const bytes = loadSample("747-villa.pdf");
    const extract = await extractPdf("747-villa.pdf", bytes);
    const audit = auditFromDrawing("747-villa.pdf", extract);
    const stamped = await stampPdf(bytes, audit, extract);
    const placed = await extractPdf("747-villa-stamped.pdf", stamped);
    assert.ok(placed.strings.some((line) => /PLANCHECK/i.test(line)));
    const label = placed.geometry.find(
      (entity) => entity.kind === "text" && /PLANCHECK/i.test(entity.value),
    );
    assert.ok(label && label.kind === "text");
    const plan = geometryBounds(extract.geometry.filter((entity) => entity.kind !== "text"));
    assert.ok(plan);
    assert.ok(
      label.p.x < plan.minX - 4 ||
        label.p.x > plan.maxX + 4 ||
        label.p.y < plan.minY - 4 ||
        label.p.y > plan.maxY + 4,
      `PLANCHECK at ${label.p.x},${label.p.y} is on the plan ${plan.minX}..${plan.maxX} x ${plan.minY}..${plan.maxY}`,
    );
  });

  it("reads the plotted Marine Drive sheet as a council PDF", async () => {
    const bytes = loadSample("marine-drive.pdf");
    const extract = await extractPdf("marine-drive.pdf", bytes);
    const audit = auditFromDrawing("marine-drive.pdf", extract);
    assert.equal(audit.occupancy, "H4");
    assert.match(audit.address, /69 Marine Drive/);
    assert.ok(extract.geometry.some((entity) => entity.kind !== "text"));
  });

  it("reads Hartley occupancy from a plotted PDF sheet", async () => {
    const bytes = loadSample("hartley-test2.pdf");
    const extract = await extractPdf("hartley-test2.pdf", bytes);
    const audit = auditFromDrawing("hartley-test2.pdf", extract);
    assert.equal(audit.occupancy, "G1");
    assert.equal(audit.occupancyNote, "medical offices");
    assert.match(audit.address, /Hartley Road/);
  });

  it("reads wall geometry from the converted woodshed plan PDF", async () => {
    const bytes = loadSample("woodshed-plan.pdf");
    const extract = await extractPdf("woodshed-plan.pdf", bytes);
    assert.ok((extract.entityCounts.POLYLINE ?? 0) > 100);
    assert.ok(extract.strings.length > 20);
  });

  it("measures glazed area from a plotted window schedule instead of trusting the XA notes", async () => {
    const bytes = await measuredWindowNotesPdf();
    const extract = await extractPdf("measured-windows.pdf", bytes);
    assert.ok(extract.strings.some((line) => /L\/G W1 2000 x 1500 x6/i.test(line)));

    const audit = auditFromDrawing("measured-windows.pdf", extract);
    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.ok(xa);
    assert.match(xa.detail, /18%/);
    assert.match(xa.detail, /24%/);
    assert.match(xa.detail, /schedule measures/);
    assert.match(xa.adjust, /1 × W1/);
    assert.match(xa.adjust, /3 × W2/);
    const windows = audit.failed.find((row) => row.id === "window-schedule");
    assert.match(windows?.detail ?? "", /pane elevations missing/);
  });

  it("passes Part N when the plotted schedule prints overall and pane sizes", async () => {
    const bytes = await windowPaneNotesPdf();
    const extract = await extractPdf("window-panes.pdf", bytes);
    const audit = auditFromDrawing("window-panes.pdf", extract);
    const windows = audit.passed.find((row) => row.id === "window-schedule");
    assert.match(windows?.detail ?? "", /W1 600 × 1200 mm/);
    assert.match(windows?.detail ?? "", /W2 600 × 1500 mm/);
  });

  it("audits a two-page council set from every sheet, not only the open page", async () => {
    const bytes = await marineDriveSetPdf();
    const extract = await extractPdf("marine-drive-set.pdf", bytes);
    assert.equal(extract.sheets.length, 2);
    assert.match(extract.sheets[0].name, /Proposed additions/i);
    assert.match(extract.sheets[1].name, /Window schedule/i);
    assert.ok(extract.sheets[0].strings.some((line) => /Occupancy H4 dwelling/i.test(line)));
    assert.equal(
      extract.sheets[0].strings.some((line) => /Window schedule/i.test(line)),
      false,
    );
    assert.ok(extract.sheets[1].strings.some((line) => /Window schedule/i.test(line)));
    assert.equal(
      extract.sheets[1].strings.some((line) => /Occupancy H4 dwelling/i.test(line)),
      false,
    );

    const fromOpenSheet = auditFromDrawing("marine-drive-set.pdf", {
      ...extract,
      texts: extract.sheets[0].texts,
      strings: extract.sheets[0].strings,
    });
    assert.equal(fromOpenSheet.occupancy, "H4");
    assert.equal(
      fromOpenSheet.passed.some((row) => row.id === "window-schedule"),
      false,
    );
    assert.equal(
      fromOpenSheet.passed.some((row) => row.id === "part-m"),
      false,
    );

    const audit = auditFromDrawing("marine-drive-set.pdf", extract);
    assert.equal(audit.occupancy, "H4");
    assert.match(audit.address, /69 Marine Drive/);
    assert.ok(audit.passed.some((row) => row.id === "window-schedule"));
    const stairs = audit.passed.find((row) => row.id === "part-m");
    assert.equal(stairs?.detail, "170 mm riser, 250 mm going");
    const xa = audit.failed.find((row) => row.id === "xa-fenestration");
    assert.ok(xa);
    assert.match(xa.detail, /16\.9%/);

    const stamped = await stampPdf(bytes, audit, extract);
    const annotated = await PDFDocument.load(stamped);
    assert.ok(annotated.getPageCount() >= 2);
  });

  it("flags unreadable sheets even when the rest of the set is readable", async () => {
    const extract = await extractPdf("notes.pdf", await marineDriveNotesPdf());
    extract.sheets.push({ name: "Scan", strings: [], geometry: [], texts: [] });
    extract.sheets.push({ ...extract.sheets[0], ocrFailed: true });
    const audit = auditFromDrawing("set.pdf", extract);
    assert.ok(audit.review?.some((row) => /No text.*sheet 2/.test(row.detail)));
    assert.ok(audit.review?.some((row) => /OCR failed on sheet 3/.test(row.detail)));
  });

  it("preserves dimensions and comparison signs on vector annotations", async () => {
    const bytes = await marineDriveNotesPdf();
    const extract = await extractPdf("notes.pdf", bytes);
    const audit = auditFromDrawing("notes.pdf", extract);
    audit.failed = [{
      id: "units", part: "M", check: "Dimensions", status: "fail",
      detail: "7.05 m² · 600 × 1200 mm", adjust: "Riser ≤ 200 mm, going ≥ 250 mm",
    }];
    const { text } = await extractText(await stampPdf(bytes, audit, extract));
    assert.match(text[0], /7\.05 m² · 600 × 1200 mm/);
    assert.match(text[0], /Riser ≤ 200 mm, going ≥ 250 mm/);
  });

  it("paginates all overflow findings and keeps warnings and review instructions", async () => {
    const bytes = await marineDriveNotesPdf();
    const audit = auditFromDrawing("notes.pdf", await extractPdf("notes.pdf", bytes));
    audit.warnings = ["Verify OCR", "Check schedule"];
    audit.failed = Array.from({ length: 19 }, (_, index) => ({
      id: `issue-${index}`, part: "M", check: `Stair ${index}`, status: "fail",
      detail: "Check 7.05 m²", adjust: `Flight ${index} · riser ≤ 200 mm, going ≥ 250 mm`,
    }));
    audit.review = [{ ...audit.failed[0], id: "manual", status: "review", adjust: "Verify manually" }];
    const stamped = await stampPdf(bytes, audit);
    const pdf = await PDFDocument.load(stamped);
    assert.ok(pdf.getPageCount() >= 4);
    const form = pdf.getForm();
    for (const row of [...audit.failed, ...audit.review]) {
      assert.equal(form.getTextField(`plancheck.${row.status}.${row.id}`).getText(), row.adjust);
    }
    const { text } = await extractText(stamped, { mergePages: true });
    for (const warning of audit.warnings) assert.ok(text.includes(warning));
    assert.match(text, /Review required/);
    assert.equal(text.match(/Check 7\.05 m²/g)?.length, 20);
  });

  it("reports extract progress once per sheet", async () => {
    const bytes = await marineDriveSetPdf();
    const seen: ExtractProgress[] = [];
    await extractPdf("marine-drive-set.pdf", bytes, {
      onProgress: (info) => seen.push({ ...info }),
    });
    assert.ok(seen.some((info) => info.page === 0));
    assert.ok(seen.some((info) => info.page === 1 && info.total === 2));
    assert.equal(seen.at(-1)?.page, 2);
    assert.equal(seen.at(-1)?.total, 2);
    assert.ok((seen[0]?.startedAt ?? 0) > 0);
    assert.ok(seen.every((info) => info.startedAt === seen[0]?.startedAt));
  });

  it("caps path entities so a CAD plot cannot explode the extract", async () => {
    const bytes = loadSample("747-villa.pdf");
    const extract = await extractPdf("747-villa.pdf", bytes, { maxEntities: 3 });
    const strokes = extract.sheets[0].geometry.filter((entity) => entity.kind !== "text");
    assert.ok(strokes.length <= 3);
    assert.equal(extract.sheets[0].safeForNotes, false);
  });

  it("measures stairs and windows from on-sheet dimensions on a thin floor plan", async () => {
    const bytes = await thinFloorplanPdf();
    const extract = await extractPdf("thin-floorplan.pdf", bytes);
    assert.ok(extract.strings.some((line) => /SCALE 1:100/i.test(line)));
    assert.ok(
      extract.geometry.some(
        (entity) => entity.kind === "text" && /170/.test(entity.value) && /riser/i.test(entity.value),
      ),
    );

    const audit = auditFromDrawing("thin-floorplan.pdf", extract);
    const stairs = audit.passed.find((row) => row.id === "part-m");
    assert.equal(stairs?.how, "measured");
    assert.equal(stairs?.detail, "170 mm riser, 250 mm going");
    const windows = audit.passed.find((row) => row.id === "window-schedule");
    assert.equal(windows?.how, "measured");
    assert.match(windows?.detail ?? "", /W1/);
  });

  it("requires review when the PDF has no notes", async () => {
    const empty = await PDFDocument.create();
    empty.addPage();
    const bytes = await empty.save();
    const extract = await extractPdf("blank.pdf", bytes);
    const audit = auditFromDrawing("blank.pdf", extract);
    assert.equal(audit.review?.some((row) => row.id === "readable-text"), true);
    assert.equal(audit.failed.length, 0);
    assert.match(audit.verdict, /review required/i);
  });

  it("OCRs a flattened notes PDF the same way as the text layer", { timeout: 180_000 }, async () => {
    const textBytes = await marineDriveNotesPdf();
    const rasterBytes = await marineDriveRasterPdf();
    const fromText = await extractPdf("marine-drive-notes.pdf", textBytes);
    const fromRaster = await extractPdf("marine-drive-notes-raster.pdf", rasterBytes);
    assert.equal(fromText.ocr, false);
    assert.equal(fromRaster.ocr, true);
    assert.ok(fromRaster.texts.some((item) => item.page === 1 && item.source === "ocr" && item.region));
    assert.equal(fromRaster.sheets[0].safeForNotes, false);
    assert.ok(fromRaster.strings.some((line) => /Occupancy H4 dwelling/i.test(line)));
    assert.ok(fromRaster.geometry.some((entity) => entity.kind === "text" && /H4/i.test(entity.value)));

    const textAudit = auditFromDrawing("marine-drive-notes.pdf", fromText);
    const rasterAudit = auditFromDrawing("marine-drive-notes-raster.pdf", fromRaster);
    const stamped = await stampPdf(rasterBytes, rasterAudit, fromRaster);
    const { text } = await extractText(stamped);
    assert.doesNotMatch(text[0], /PLANCHECK/i);
    assert.match(text[1], /PLANCHECK/i);
    assert.equal(rasterAudit.occupancy, "H4");
    assert.match(rasterAudit.address, /69 Marine Drive/);
    assert.equal(rasterAudit.occupancy, textAudit.occupancy);
    const stairs = rasterAudit.passed.find((row) => row.id === "part-m");
    assert.match(stairs?.detail ?? "", /170/);
    assert.match(stairs?.detail ?? "", /250/);
    assert.ok(rasterAudit.warnings?.some((line) => /OCR/i.test(line)));
  });
});

describe("sheet names", () => {
  it("names a sheet from the first title-like line", () => {
    assert.equal(
      nameSheet(["Occupancy H4 dwelling", "Proposed additions and alterations"], 0),
      "Sheet 1 · Proposed additions and alterations",
    );
    assert.equal(nameSheet(["Erf 672", "Window schedule W1-W19"], 1), "Sheet 2 · Window schedule W1-W19");
    assert.equal(nameSheet(["Erf 672"], 0), "Sheet 1");
  });
});

describe("pdf text reconstruction", () => {
  it("joins neighbouring glyphs and splits far-apart room labels", () => {
    const lines = reconstructPdfLines([
      { str: "O", x: 10, y: 100, width: 7, height: 11, fontSize: 11 },
      { str: "c", x: 17, y: 100, width: 7, height: 11, fontSize: 11 },
      { str: "c", x: 24, y: 100, width: 7, height: 11, fontSize: 11 },
      { str: "H4", x: 40, y: 100, width: 16, height: 11, fontSize: 11 },
      { str: "KITCHEN", x: 200, y: 100, width: 50, height: 11, fontSize: 11 },
      { str: "LOUNGE", x: 10, y: 70, width: 40, height: 11, fontSize: 11 },
    ]);
    assert.deepEqual(
      lines.map((line) => line.value),
      ["Occ H4", "KITCHEN", "LOUNGE"],
    );
  });
});

it("still reads scanned notes behind an otherwise complete vector title block", { timeout: 180_000 }, async () => {
  const pdf = await PDFDocument.load(loadSample("marine-drive-notes-raster.pdf"));
  const page = pdf.getPage(0);
  for (let n = 0; n < 6; n++) {
    page.drawText(`Drawing reference ${n}`, { x: 650, y: 400 - n * 20, size: 10 });
  }
  const extract = await extractPdf("mixed.pdf", await pdf.save());
  assert.ok(extract.texts.some(line => line.source === "vector" && line.value.includes("Drawing reference")));
  assert.ok(extract.texts.some(line => line.source === "ocr" && line.value.includes("Marine Drive")));
  assert.equal(auditFromDrawing("mixed.pdf", extract).occupancy, "H4");
});
