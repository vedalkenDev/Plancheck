import { evidenceRegion } from "./evidence";
import type { DrawingExtract, DrawingSheet, DrawingText, GeomEntity } from "@/lib/pdf/types";
import {
  createOcrSession,
  linesFromOcr,
  mergePageText,
  pageHasLargeRaster,
  pageNeedsOcr,
  rasterPdfPage,
  type OcrSession,
} from "@/lib/pdf/ocr";
import { extractPagePaths, MAX_PAGE_PATHS } from "@/lib/pdf/paths";
import { reconstructPdfLines, uniqueLines } from "@/lib/pdf/text";
import { extractTextItems, getDocumentProxy } from "unpdf";

export type ExtractProgress = {
  page: number;
  total: number;
  startedAt?: number;
  ocr?: boolean;
};

export type ExtractPdfOptions = {
  onProgress?: (info: ExtractProgress) => void;
  maxEntities?: number;
};

const SHEET_TITLE =
  /proposed|window schedule|\bschedule\b|elevation|section|layout|(?:site|floor|roof)\s*plan|title\s*block/i;

/**
 * Council packs are PDF. Vector text is read first. Flattened / scanned sheets
 * (no text layer, or notes pasted as a picture) go through in-browser WASM OCR
 * so Check still sees titles, millimetres, and schedules.
 */
export async function extractPdf(
  filename: string,
  bytes: Uint8Array | ArrayBuffer,
  options: ExtractPdfOptions = {},
): Promise<DrawingExtract> {
  const source = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const data = new Uint8Array(source);
  const maxEntities = options.maxEntities ?? MAX_PAGE_PATHS;
  const startedAt = Date.now();
  options.onProgress?.({ page: 0, total: 0, startedAt });
  const pdf = await getDocumentProxy(data);
  let ocr: OcrSession | null = null;
  try {
    const { totalPages, items } = await extractTextItems(pdf);
    options.onProgress?.({ page: 0, total: totalPages, startedAt });
    const sheets: DrawingSheet[] = [];
    const texts: DrawingText[] = [];
    const strings: string[] = [];
    const geometry: GeomEntity[] = [];
    const entityCounts: Record<string, number> = { PAGE: totalPages };
    let usedOcr = false;

    for (let page = 0; page < totalPages; page += 1) {
      options.onProgress?.({ page: page + 1, total: totalPages, startedAt });
      let lines = reconstructPdfLines(items[page] ?? []);
      const vectorCount = lines.length;
      let pageGeometry: GeomEntity[] = [];
      let safeForNotes = false;
      let ocrFailed = false;
      let width = 0;
      let height = 0;
      try {
        const paths = await extractPagePaths(pdf, page + 1, maxEntities);
        safeForNotes = paths.safeForNotes;
        pageGeometry = paths.geometry;
        width = paths.width;
        height = paths.height;
      } catch {
        pageGeometry = [];
      }
      if (!width || !height) {
        try {
          const pdfPage = await pdf.getPage(page + 1);
          const viewport = pdfPage.getViewport({ scale: 1 });
          width = viewport.width;
          height = viewport.height;
        } catch {
          width = 595.28;
          height = 841.89;
        }
      }
      const rasterNotes = pageNeedsOcr(lines) || (!safeForNotes && await pageHasLargeRaster(pdf, page + 1));
      if (rasterNotes) {
        options.onProgress?.({ page: page + 1, total: totalPages, startedAt, ocr: true });
        try {
          ocr ??= await createOcrSession();
          const { image, scale } = await rasterPdfPage(pdf, page + 1, width, height);
          const ocrLines = linesFromOcr(await ocr.recognize(image), scale, height);
          if (ocrLines.length) {
            lines = [...lines, ...ocrLines];
          }
        } catch {
          ocrFailed = true;
        }
      }
      const viewport = (await pdf.getPage(page + 1)).getViewport({ scale: 1 });
      const candidates = lines.map((line, index): DrawingText & typeof line => {
        const { x, y, width: w, height: h } = line;
        const vector = index < vectorCount;
        // OCR boxes already use the rendered viewport. Vector glyphs use PDF user space.
        const bounds = vector
          ? [...viewport.convertToViewportPoint(x, y), ...viewport.convertToViewportPoint(x + w, y + h)]
          : [x, height - y - h, x + w, height - y];
        return {
          ...line,
          kind: "text",
          page: page + 1,
          source: vector ? "vector" : "ocr",
          region: evidenceRegion(bounds, width, height),
        };
      });
      const pageTexts = rasterNotes ? mergePageText(candidates) : candidates;
      const added = pageTexts.length - vectorCount;
      if (added) {
        usedOcr = true;
        entityCounts.OCR = (entityCounts.OCR ?? 0) + added;
      }
      const pageStrings = uniqueLines(pageTexts.map((item) => item.value));
      for (const line of pageTexts) {
        pageGeometry.push({
          kind: "text",
          p: { x: line.x, y: line.y },
          height: line.height || 12,
          width: line.width,
          value: line.value,
        });
      }
      for (const entity of pageGeometry) {
        const kind = entity.kind.toUpperCase();
        entityCounts[kind] = (entityCounts[kind] ?? 0) + 1;
      }
      sheets.push({
        name: nameSheet(pageStrings, page),
        safeForNotes,
        ocrFailed,
        geometry: pageGeometry,
        texts: pageTexts,
        strings: pageStrings,
        width,
        height,
      });
      texts.push(...pageTexts);
      strings.push(...pageStrings);
      geometry.push(...pageGeometry);
      await yieldToUi();
    }

    void filename;
    const first = sheets[0];
    return {
      format: "pdf",
      texts,
      strings: uniqueLines(strings),
      entityCounts,
      geometry,
      sheets,
      pageWidth: first?.width,
      pageHeight: first?.height,
      ocr: usedOcr,
    };
  } finally {
    await ocr?.terminate().catch(() => undefined);
    await pdf.cleanup().catch(() => undefined);
    await pdf.loadingTask.destroy().catch(() => undefined);
  }
}

export function nameSheet(strings: string[], index: number) {
  const titled = strings.find((line) => {
    const trimmed = line.trim();
    return trimmed.length >= 8 && trimmed.length <= 72 && SHEET_TITLE.test(trimmed);
  });
  return titled ? `Sheet ${index + 1} · ${titled.trim()}` : `Sheet ${index + 1}`;
}

function yieldToUi() {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}
