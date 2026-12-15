import type { AuditSample } from "@/data/types";
import type { DrawingExtract } from "@/lib/pdf/types";
import { readFenestration } from "@/lib/sans/fenestration";
import {
  evaluateRules,
  findAddresses,
  occupancyOf,
} from "@/lib/sans/rules";
import { readSheet } from "@/lib/sans/sheet";

export function auditFromDrawing(
  filename: string,
  extract: DrawingExtract,
): AuditSample {
  const blob = extract.strings.join("\n");
  const fileStem = slugify(filename.replace(/\.pdf$/i, "") || "drawing");
  const occupancy = occupancyOf(extract);
  const addresses = findAddresses(blob);
  const erfMatch = blob.match(/erf\s*[:#]?\s*[\w\s,-]{2,40}/i);
  const project =
    extract.strings.find((line) => /proposed/i.test(line)) ??
    extract.strings.find((line) => line.length > 24) ??
    filename;

  // Complete each schedule on its own page before combining the set.
  const active = new Set(extract.texts.map((line) => line.page).filter(Boolean));
  const pages = extract.sheets.filter((_, index) => !active.size || active.has(index + 1));
  const sources = (pages.length ? pages : [extract]).map((page) => ({
    page,
    measurements: readSheet({ ...extract, ...page, sheets: [] }),
  }));
  const windows = sources.flatMap(({ measurements }) => measurements.windows);
  const fenestration = readFenestration(blob, windows);
  const ctx = {
    filename,
    extract,
    blob,
    occupancy: occupancy.code,
    occupancyNote: occupancy.note,
    addresses,
    windows,
    fenestration,
    sources,
  };

  const { passed, failed, review } = evaluateRules(ctx);
  const warnings: string[] = [];
  extract.sheets.forEach((page, index) => {
    const unreadable = !page.strings.length && extract.sheets.length > 1;
    if (!page.ocrFailed && !unreadable) return;
    const detail = page.ocrFailed
      ? `OCR failed on sheet ${index + 1}. Some notes may be missing.`
      : `No text could be read on sheet ${index + 1}.`;
    review.push({
      id: `ocr-${index + 1}`,
      status: "review",
      part: "A",
      check: "Readability",
      evidence: [{ page: index + 1, quote: page.name }],
      detail,
      adjust: "Verify the original sheet or upload a vector PDF.",
    });
  });
  if (extract.ocr) {
    warnings.push(
      "Notes were read with on-device OCR. Confirm millimetres and occupancy against the sheet.",
    );
  }
  if (extract.strings.length < 5) {
    warnings.push(
      "This PDF has little readable text even after OCR. Plot from CAD as a vector PDF so titles, notes, and schedules stay selectable. Faint scans and outline-only lettering still fail.",
    );
  }
  if (
    fenestration.storeys.some((row) => row.printedPercent !== undefined && row.measuredPercent === undefined)
  ) {
    warnings.push(
      "XA percentages were read from the notes, not measured from window sizes. Add overall width × height on the window schedule to check the titleblock figure.",
    );
  }

  const verdict = review.length
    ? (failed.length ? "Changes and review required." : "Review required.")
    : failed.length === 0
      ? "Checks we could read look complete. Still a pre-submission audit, not approval."
      : failed.length <= 4
        ? "Close, not council-ready."
        : "Not council-ready.";

  return {
    id: `upload-${fileStem}`,
    slug: fileStem,
    label: filename,
    fileStem,
    project,
    erf: erfMatch ? erfMatch[0].replace(/\s+/g, " ").trim() : null,
    address: addresses[0]?.full ?? "Not found on the drawing",
    occupancy: occupancy.code,
    occupancyNote: occupancy.note,
    verdict,
    passed,
    failed,
    review,
    warnings,
    format: extract.format,
  };
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "drawing"
  );
}
