import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import type { AuditSample } from "@/data/types";
import { DISCLAIMER, ENGINE_NOTE, evidenceText, howLabel, observationText } from "../checklist";
import { summary, type Comparison } from "../revisions";
import { wrap } from "./stamp";
import { drawingHeader, embedDrawingFont, graphite } from "./identity";

export async function auditPdf(audit: AuditSample, done: Record<string, boolean>, comparison?: Comparison) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`PlanCheck • ${audit.label}`);
  const font = await embedDrawingFont(pdf);
  const header = await drawingHeader(pdf, "Drawing audit");
  const ink = graphite;
  const muted = rgb(.35, .35, .33);
  const accent = rgb(.62, .22, .09);
  const red = rgb(.69, .17, .12);
  let page!: PDFPage;
  let y = 0;

  function reserve(height: number) {
    if (y - height >= 56) return;
    page = pdf.addPage([595, 842]);
    header(page);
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
    reserve(126);
    page.drawRectangle({ x: 48, y, width: 499, height: 1, color: accent });
    y -= 9;
    text(title, 14, ink, 55);
  }

  const checks = [
    { label: "Failed", count: audit.failed.length, color: red },
    { label: "For review", count: audit.review?.length ?? 0, color: accent },
    { label: "Passed", count: audit.passed.length, color: ink },
  ];
  text(audit.project, 18, ink, 48);
  text([audit.address, audit.erf].filter(Boolean).join(" • "));
  text(audit.label, 9, muted);
  text(`Occupancy    ${audit.occupancy} • ${audit.occupancyNote}`, 10, muted);
  y -= 10;
  text(audit.verdict, 13, ink, 84);
  reserve(84);
  const band = rgb(.96, .957, .938);
  const column = 499 / checks.length;
  const top = y - 4;
  page.drawRectangle({ x: 48, y: top - 52, width: 499, height: 52, color: band });
  for (const [i, check] of checks.entries()) {
    const x = 48 + column * i;
    page.drawRectangle({ x, y: top - 52, width: 2, height: 52, color: check.color });
    page.drawText(String(check.count), { x: x + 11, y: top - 24, font, size: 18, color: check.color });
    page.drawText(check.label, { x: x + 11, y: top - 40, font, size: 9, color: ink });
  }
  y = top - 62;
  text(`${audit.failed.filter(row => done[row.id]).length} actions marked done. Ticks do not change audit results.`, 9, muted);
  for (const warning of audit.warnings ?? []) text(warning, 10, red);
  text(ENGINE_NOTE, 9, muted, 30);
  text(DISCLAIMER, 9, muted);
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
    if (!rows.length) continue;
    section(`${label}    /    ${rows.length}`);
    for (const [index, row] of rows.entries()) {
      reserve(85);
      y -= 6;
      page.drawRectangle({ x: 48, y, width: 499, height: .45, color: rgb(.82, .82, .8) });
      y -= 10;
      text(`${String(index + 1).padStart(2, "0")}   /   ${row.part}    /    ${row.check}`, 12, row.status === "fail" ? red : ink, 48);
      text(howLabel(row), 9, muted, 18);
      text(row.detail);
      if (row.status !== "pass") {
        const action = row.status === "review" ? "Verify" : done[row.id] ? "Marked done" : "Open action";
        text(`${action} • ${row.adjust}`, 10, ink);
      }
      for (const item of row.observations ?? []) text(observationText(item), 9, muted);
      for (const item of row.evidence ?? []) text(evidenceText(item), 9, muted);
    }
  }
  pdf.getPages().forEach((sheet, index, pages) => {
    sheet.drawText("PlanCheck    /    Pre-submission review    /    Not municipal approval", { font, size: 8, x: 48, y: 30, color: muted });
    sheet.drawText(`Page ${index + 1} of ${pages.length}`, { font, size: 8, x: 480, y: 30, color: muted });
  });
  return pdf.save();
}
