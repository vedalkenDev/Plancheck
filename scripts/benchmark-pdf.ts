import { readFile } from "node:fs/promises";
import { extractPdf } from "../src/lib/pdf/extract";
import { auditFromDrawing } from "../src/lib/pdf/audit-from-drawing";

async function benchmark() {
  const rows = [];
  for (const name of ["marine-drive-notes", "marine-drive-set", "courtyard-set", "marine-drive-notes-raster"]) {
    const bytes = await readFile(`fixtures/samples/${name}.pdf`);
    const start = performance.now();
    const extract = await extractPdf(name, bytes);
    const extracted = performance.now();
    const audit = auditFromDrawing(name, extract);
    const elapsed = performance.now() - extracted;
    if (extract.sheets.some(sheet => sheet.ocrFailed) || !extract.strings.length) {
      throw new Error(`Incomplete extraction for ${name}`);
    }
    rows.push({
      name, sheets: extract.sheets.length, lines: extract.texts.length,
      ocr: extract.ocr, failed: audit.failed.length, review: audit.review?.length,
      extractMs: Math.round(extracted - start), auditMs: Math.round(elapsed),
    });
  }
  console.table(rows);
}

void benchmark();
