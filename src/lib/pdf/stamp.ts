import type { AuditSample } from "@/data/types";
import type { DrawingExtract } from "@/lib/pdf/types";
import { DISCLAIMER, evidenceText, observationText, sourceLabel } from "@/lib/checklist";
import { cardsFromAudit, layoutNoteCards, type PlacedCard } from "@/lib/pdf/space";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

async function loadFont() {
  const path = "/fonts/DejaVuSans.ttf";
  if (typeof window === "undefined") {
    return process.getBuiltinModule("node:fs").readFileSync(`public${path}`);
  }
  const response = await fetch(path);
  if (!response.ok) throw new Error("Cannot load annotation font");
  return new Uint8Array(await response.arrayBuffer());
}

export async function embedDrawingFont(pdf: PDFDocument) {
  const [{ default: fontkit }, bytesForFont] = await Promise.all([
    import("@pdf-lib/fontkit"),
    loadFont(),
  ]);
  pdf.registerFontkit(fontkit);
  return pdf.embedFont(bytesForFont, { subset: true, features: { liga: false } });
}

/** Only annotate pages with known occupied space. Paginate everything else. */
export async function stampPdf(
  bytes: ArrayBuffer | Uint8Array,
  audit: AuditSample,
  extract?: DrawingExtract,
) {
  const pdf = await PDFDocument.load(bytes);
  const font = await embedDrawingFont(pdf);
  const remaining = cardsFromAudit(audit);

  if (extract) {
    const pages = pdf.getPages();
    for (let index = 0; index < pages.length && remaining.length; index += 1) {
      const page = pages[index];
      const { width, height } = page.getSize();
      const sheet = extract.sheets[index];
      if (!sheet?.safeForNotes || sheet.width !== width || sheet.height !== height) continue;
      const geometry = sheet.geometry;
      const eligible = remaining.filter((card) => !card.pages?.length || card.pages.includes(index + 1));
      const { placed } = layoutNoteCards(geometry, { width, height }, eligible);
      for (const item of placed) {
        if (drawCard(page, item, font)) remaining.splice(remaining.indexOf(item.card), 1);
      }
    }
  }

  if (remaining.length || audit.warnings?.length || audit.review?.length) {
    drawNotes(pdf, audit, new Set(remaining.map((card) => card.id)), font);
  }
  return pdf.save({ updateFieldAppearances: false });
}

function drawCard(page: PDFPage, item: PlacedCard, font: PDFFont) {
  const { rect, card } = item;
  const fail = card.id !== "verdict";
  const ink = rgb(0.11, 0.1, 0.09);
  const accent = fail ? rgb(0.72, 0.11, 0.11) : ink;
  const mute = rgb(0.42, 0.41, 0.4);
  const lines = wrap(font, card.body, 7.5, rect.w - 16);
  if (font.widthOfTextAtSize(card.title, 9) > rect.w - 16 ||
      29 + lines.length * 9.5 > rect.h ||
      lines.some((line) => font.widthOfTextAtSize(line, 7.5) > rect.w - 16)) {
    return false;
  }
  page.drawRectangle({
    x: rect.x,
    y: rect.y,
    width: rect.w,
    height: rect.h,
    color: rgb(1, 1, 1),
    borderColor: accent,
    borderWidth: 1,
    opacity: 0.96,
  });
  const pad = 8;
  const titleSize = 9;
  const bodySize = 7.5;
  let y = rect.y + rect.h - pad - titleSize;
  page.drawText(card.title, {
    x: rect.x + pad,
    y,
    size: titleSize,
    font,
    color: accent,
  });
  y -= titleSize + 4;
  const leading = bodySize + 2;
  for (const line of lines) {
    page.drawText(line, {
      x: rect.x + pad,
      y,
      size: bodySize,
      font,
      color: line.startsWith("Not a stamp") ? mute : ink,
    });
    y -= leading;
  }
  return true;
}

function drawNotes(pdf: PDFDocument, audit: AuditSample, remaining: Set<string>, font: PDFFont) {
  const ink = rgb(0.11, 0.1, 0.09);
  const red = rgb(0.72, 0.11, 0.11);
  const amber = rgb(0.55, 0.32, 0.02);
  const drawings = pdf.getPages();
  const linkInk = rgb(0.06, 0.31, 0.55);
  let page: PDFPage;
  let y = 0;

  function reserve(height: number) {
    if (y - height >= 42) return;
    page = pdf.addPage([595.28, 841.89]);
    page.drawText("PLANCHECK  /  Drawing notes", { x: 48, y: 790, size: 15, font });
    page.drawText(DISCLAIMER, { x: 48, y: 24, size: 8, font });
    y = 758;
  }

  function paragraph(text: string, size = 9, color = ink, target?: PDFPage) {
    for (const line of wrap(font, text, size, 499)) {
      reserve(size + 5);
      page.drawText(line, { x: 48, y, size, font, color });
      if (target) {
        const link = pdf.context.obj({
          Type: "Annot", Subtype: "Link", Border: [0, 0, 0],
          Rect: [48, y - 2, 48 + font.widthOfTextAtSize(line, size), y + size],
          Dest: [target.ref, "Fit"],
        });
        page.node.addAnnot(pdf.context.register(link));
      }
      y -= size + 5;
    }
  }

  paragraph(audit.project, 12);
  paragraph(`${audit.address}  ·  ${audit.occupancy} ${audit.occupancyNote}`);
  paragraph(audit.verdict, 11);
  for (const warning of audit.warnings ?? []) {
    paragraph(`Warning · ${warning}`, 9, amber);
  }

  for (const row of [...(audit.review ?? []), ...audit.failed.filter((r) => remaining.has(r.id))]) {
    const review = row.status === "review";
    const title = `${review ? "Review required" : "Failed"} · ${row.part} · ${row.check}`;
    const adjustment = wrap(font, row.adjust, 9, 485);
    const height = Math.max(44, adjustment.length * 14 + 12);
    reserve(Math.min(716, 52 + wrap(font, row.detail, 9, 499).length * 14 + height));
    y -= 12;
    paragraph(title, 11, review ? amber : red);
    paragraph(sourceLabel(row));
    paragraph(row.detail);
    for (const item of row.evidence ?? []) {
      const target = item.page ? drawings[item.page - 1] : undefined;
      paragraph(evidenceText(item), 8, target ? linkInk : ink, target);
    }
    for (const item of row.observations ?? []) paragraph(observationText(item));
    // Keep normal adjustments editable. Very long instructions flow across pages.
    if (height > 600 || row.adjust.split(/\s+/).some((word) => font.widthOfTextAtSize(word, 9) > 485)) {
      paragraph(row.adjust);
      continue;
    }
    reserve(height + 10);
    const form = pdf.getForm();
    const name = `plancheck.${row.status}.${row.id}`;
    let fieldName = name;
    for (let n = 2; form.getFieldMaybe(fieldName); n++) fieldName = `${name}-${n}`;
    const field = form.createTextField(fieldName);
    field.enableMultiline();
    field.setText(row.adjust);
    field.addToPage(page!, { x: 48, y: y - height, width: 499, height, font, borderWidth: 1 });
    field.setFontSize(9);
    field.updateAppearances(font);
    y -= height + 10;
  }
}

export function wrap(font: PDFFont, text: string, size: number, width: number) {
  const paragraphs = text.split("\n").map((part) => part.trim()).filter(Boolean);
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/);
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) {
        line = next;
        continue;
      }
      if (line) {
        lines.push(line);
      }
      line = "";
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    if (line) {
      lines.push(line);
    }
  }
  return lines;
}
