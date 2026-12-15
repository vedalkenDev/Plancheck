import type { AuditSample, Check, CheckEvidence, Observation } from "@/data/types";

export const DISCLAIMER =
  "Not a stamp. Not municipal approval. Competent person and owner signatures still required.";

export const ENGINE_NOTE =
  "Plancheck uses a SANS 10400 drawing-rule index, not the full book. Printed values come from drawing text. Calculated values use those inputs. Verify OCR against the original sheet.";

export function howLabel(row: Check) {
  const method = row.observations?.some((item) => item.calculated)
    ? "calculated"
    : row.how === "measured" ? "printed dimensions or values" : "drawing notes";
  return `${row.clause ?? "SANS 10400"} · ${method}`;
}

export function observationText(item: Observation) {
  const page = item.evidence?.[0]?.page;
  return [
    [item.label, item.status, page && `Sheet ${page}`].filter(Boolean).join(" · "),
    item.printed && `Printed ${item.printed}`,
    item.calculated && `Calculated ${item.calculated}`,
  ].filter(Boolean).join("\n");
}

export function sourcePages(row: Check) {
  const failures = row.observations?.filter((item) => item.status === "fail")
    .flatMap((item) => item.evidence ?? []);
  const evidence = failures?.length ? failures : row.evidence;
  return [...new Set(evidence?.flatMap((item) => item.page ? [item.page] : []))].sort((a, b) => a - b);
}

export function sourceLabel(row: Check) {
  const pages = sourcePages(row);
  return pages.length ? `Sheet${pages.length === 1 ? "" : "s"} ${pages.join(", ")}` : "";
}

export function ocrLabel(item: CheckEvidence) {
  if (item.source !== "ocr") return "";
  return item.confidence === undefined ? "OCR" : `OCR ${Math.round(item.confidence)}%`;
}

export function evidenceText(item: CheckEvidence) {
  return [item.page && `Sheet ${item.page}`, ocrLabel(item), item.quote].filter(Boolean).join(" · ");
}

function supportingText(row: Check) {
  return [
    ...(row.observations ?? []).map(observationText),
    ...(row.evidence ?? []).map(evidenceText),
  ];
}

function rowMeta(row: Check) {
  const clause = row.clause ?? "SANS 10400";
  const how = row.observations?.some((item) => item.calculated) ? "calculated" : row.how === "measured" ? "measured from printed values" : "notes";
  return `${clause}, ${how}`;
}

export function auditToReport(audit: AuditSample): string {
  const passed = audit.passed.flatMap(
    (row) => [`${row.part} — ${row.check} — ${row.detail} (Pass) [${rowMeta(row)}]`, ...supportingText(row)],
  );

  const failed = audit.failed.flatMap((row) => [
    `${row.part} — ${row.check} [${rowMeta(row)}]`,
    row.detail,
    `Adjust: ${row.adjust}`,
    ...supportingText(row),
    "",
  ]);

  return [
    "Plancheck",
    audit.project,
    "",
    `Address: ${audit.address}`,
    audit.erf ? `Erf: ${audit.erf}` : null,
    `Occupancy: ${audit.occupancy} · ${audit.occupancyNote}`,
    `Verdict: ${audit.verdict}`,
    "",
    DISCLAIMER,
    ENGINE_NOTE,
    "",
    ...(audit.warnings?.length ? ["WARNINGS", ...audit.warnings, ""] : []),
    ...(audit.review?.length ? [
      "REVIEW REQUIRED",
      ...audit.review.flatMap((row) => [
        `${row.part} — ${row.check} [${rowMeta(row)}]`,
        row.detail,
        `Review: ${row.adjust}`,
        ...supportingText(row),
        "",
      ]),
    ] : []),
    "PASSED",
    ...passed,
    "",
    "FAILED",
    ...failed,
    "Finding first. Fixing is the job.",
    "Luqmaan Sayed",
  ]
    .filter((line) => line !== null)
    .join("\n")
    .trimEnd()
    .concat("\n");
}

export function downloadBlob(
  filename: string,
  contents: string | Uint8Array | ArrayBuffer,
  mime: string,
) {
  const blob = new Blob([asBlobPart(contents)], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function asBlobPart(contents: string | Uint8Array | ArrayBuffer): BlobPart {
  if (typeof contents === "string" || contents instanceof ArrayBuffer) {
    return contents;
  }
  const copy = new ArrayBuffer(contents.byteLength);
  new Uint8Array(copy).set(contents);
  return copy;
}
