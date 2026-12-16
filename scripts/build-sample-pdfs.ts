import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  courtyardSetPdf,
  revisionSetPdf,
  marineDriveNotesPdf,
  marineDriveRasterPdf,
  marineDriveSetPdf,
  measuredWindowNotesPdf,
  thinFloorplanPdf,
  windowPaneNotesPdf,
} from "../src/lib/pdf/fixture";

// The original council sheets and third-party PDFs are kept as static samples.
const samples = {
  "courtyard-set.pdf": courtyardSetPdf,
  "revision-set.pdf": revisionSetPdf,
  "marine-drive-notes.pdf": marineDriveNotesPdf,
  "marine-drive-notes-raster.pdf": marineDriveRasterPdf,
  "marine-drive-set.pdf": marineDriveSetPdf,
  "measured-windows-notes.pdf": measuredWindowNotesPdf,
  "thin-floorplan.pdf": thinFloorplanPdf,
  "window-panes-notes.pdf": windowPaneNotesPdf,
};

async function main() {
  const directory = process.argv[2] ?? "fixtures/samples";
  await mkdir(directory, { recursive: true });
  for (const [filename, generate] of Object.entries(samples)) {
    const path = join(directory, filename);
    await writeFile(path, await generate());
    console.log("wrote", path);
  }
}

void main();
