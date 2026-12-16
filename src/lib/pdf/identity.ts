import { rgb, type PDFDocument, type PDFPage } from "pdf-lib";

export const graphite = rgb(25 / 255, 25 / 255, 24 / 255);
const signal = rgb(1, 136 / 255, 83 / 255);
const paper = rgb(245 / 255, 244 / 255, 239 / 255);

async function readAsset(path: string) {
  if (typeof window === "undefined") {
    return process.getBuiltinModule("node:fs").readFileSync(`public${path}`);
  }
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Cannot load PDF resource ${path}`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function embedDrawingFont(pdf: PDFDocument) {
  const [{ default: fontkit }, bytes] = await Promise.all([
    import("@pdf-lib/fontkit"),
    readAsset("/fonts/DejaVuSans.ttf"),
  ]);
  pdf.registerFontkit(fontkit);
  return pdf.embedFont(bytes, { subset: true, features: { liga: false } });
}

// Use the same title block on every new sheet. Never draw it over an architect's plan.
export async function drawingHeader(pdf: PDFDocument, title: string) {
  const [logo, mono] = await Promise.all([
    readAsset("/brand/lockup.png").then(bytes => pdf.embedPng(bytes)),
    readAsset("/fonts/GeistMono-SemiBold.ttf").then(bytes => pdf.embedFont(bytes, { subset: true })),
  ]);
  const date = new Date().toISOString().slice(0, 10);
  return (page: PDFPage) => {
    const { width, height } = page.getSize();
    const y = height - 62;
    page.drawRectangle({ x: 0, y, width, height: 62, color: paper });
    page.drawImage(logo, { x: 48, y: y + 19, ...logo.scaleToFit(137, 24) });
    page.drawRectangle({ x: 202, y: y + 22, width: 2, height: 18, color: signal });
    page.drawText(title, { x: 220, y: y + 27, size: 10, color: graphite, font: mono });
    page.drawText(date, { x: width - 48 - mono.widthOfTextAtSize(date, 9), y: y + 28, size: 9, color: graphite, font: mono });
  };
}
