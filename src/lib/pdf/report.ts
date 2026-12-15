import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import type { AuditSample } from "@/data/types";
import { DISCLAIMER, ENGINE_NOTE, evidenceText, howLabel, observationText } from "../checklist";
import { summary, type Comparison } from "../revisions";
import { embedDrawingFont, wrap } from "./stamp";

export async function auditPdf(audit: AuditSample, done: Record<string, boolean>, comparison?: Comparison) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Plancheck • ${audit.label}`);
  const font = await embedDrawingFont(pdf);
  const ink = rgb(.09, .16, .23);
  const muted = rgb(.31, .38, .45);
  const accent = rgb(.02, .39, .38);
  const red = rgb(.69, .17, .12);
  const date = new Date().toISOString().slice(0, 10);
  let page: PDFPage;
  let y = 0;

  function reserve(height: number) {
    if (y - height >= 56) return;
    page = pdf.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 782, width: 595, height: 60, color: ink });
    page.drawText("Plancheck    /    Drawing audit", { font, size: 14, x: 48, y: 806, color: rgb(1, 1, 1) });
    page.drawText(date, { font, size: 10, x: 480, y: 806, color: rgb(1, 1, 1) });
    y = 754;
  }
  function text(value: string, size = 10, color = ink, keep = 0) {
    const lines = wrap(font, value, size, 499);
    reserve(Math.min(680, (size + 5) * lines.length + keep));
    for (const line of lines) {
      reserve(size + 5);
      y -= size;
      page.drawText(line, { font, size, x: 48, y, color });
      y -= 5;
    }
  }
  function section(title: string) {
    y -= 12;
    reserve(100);
    page.drawRectangle({ x: 48, y, width: 499, height: 1, color: accent });
    y -= 9;
    text(title, 14, accent, 55);
  }

  text(audit.project, 18);
  text([audit.address, audit.erf].filter(Boolean).join(" • "));
  text(audit.label, 9, muted);
  text(`Occupancy    ${audit.occupancy} • ${audit.occupancyNote}`, 10, muted);
  y -= 10;
  text(audit.verdict, 13);
  text(`${audit.failed.length} failed    /    ${audit.review?.length ?? 0} for review    /    ${audit.passed.length} passed`);
  text(`${audit.failed.filter(row => done[row.id]).length} actions marked done. Ticks do not change audit results.`, 9, muted);
  text(ENGINE_NOTE, 9, muted);
  text(DISCLAIMER, 9, muted);
  for (const warning of audit.warnings ?? []) text(warning, 10, red);
  if (comparison) {
    section("Revision comparison");
    text(`Previous PDF • ${comparison.previous}`);
    text(summary(comparison).join("    /    "), 10, accent);
    text("Uncertain includes missing or incomplete evidence. Confirm both PDFs cover the same scope.", 9, muted);
    for (const { kind, before, after } of comparison.changes) {
      y -= 6;
      text(`${kind}    /    ${after?.check ?? before?.check}`, 11, ink, 35);
      if (before) text(`Before • ${before.status} • ${before.detail}`, 9, muted);
      text(after ? `Now • ${after.status} • ${after.detail}` : "Now • No result", 9);
    }
  }
  for (const [label, rows] of [["Failed", audit.failed], ["Review required", audit.review ?? []], ["Passed", audit.passed]] as const) {
    section(`${label}    /    ${rows.length}`);
    if (!rows.length) text("No results in this section.", 9, muted);
    for (const row of rows) {
      y -= 9;
      text(`${row.part}    /    ${row.check}`, 12, row.status === "fail" ? red : ink, 48);
      text(howLabel(row), 9, muted, 18);
      text(row.detail);
      if (row.status !== "pass") {
        const action = row.status === "review" ? "Verify" : done[row.id] ? "Marked done" : "Open action";
        text(`${action} • ${row.adjust}`, 10, accent);
      }
      for (const item of row.observations ?? []) text(observationText(item), 9, muted);
      for (const item of row.evidence ?? []) text(evidenceText(item), 9, muted);
    }
  }
  pdf.getPages().forEach((sheet, index, pages) => {
    sheet.drawText("Pre-submission review    /    Not municipal approval", { font, size: 8, x: 48, y: 30, color: muted });
    sheet.drawText(`Page ${index + 1} of ${pages.length}`, { font, size: 8, x: 480, y: 30, color: muted });
  });
  return pdf.save();
}
