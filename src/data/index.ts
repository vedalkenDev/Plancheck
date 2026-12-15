import type { SampleDrawing } from "./types";

export type { AuditSample, FailedCheck, PassedCheck, SampleDrawing } from "./types";

export const sampleDrawings: SampleDrawing[] = [
  {
    id: "marine-drive-notes",
    label: "69 Marine Drive (PDF notes)",
    href: "/samples/marine-drive-notes.pdf",
  },
  {
    id: "marine-drive-notes-raster",
    label: "69 Marine Drive (scanned notes)",
    href: "/samples/marine-drive-notes-raster.pdf",
  },
  {
    id: "marine-drive-set",
    label: "69 Marine Drive (2 sheets)",
    href: "/samples/marine-drive-set.pdf",
  },
  {
    id: "courtyard-set",
    label: "Courtyard house (two flights)",
    href: "/samples/courtyard-set.pdf",
  },
  {
    id: "revision-set",
    label: "Office (conflicting revisions)",
    href: "/samples/revision-set.pdf",
  },
  {
    id: "window-panes-notes",
    label: "Window panes (notes)",
    href: "/samples/window-panes-notes.pdf",
  },
  {
    id: "measured-windows-notes",
    label: "Window sizes, no panes (notes)",
    href: "/samples/measured-windows-notes.pdf",
  },
  {
    id: "marine-drive-pdf",
    label: "69 Marine Drive (PDF sheet)",
    href: "/samples/marine-drive.pdf",
  },
  {
    id: "hartley-pdf",
    label: "130 Hartley Road (PDF sheet)",
    href: "/samples/hartley-test2.pdf",
  },
  {
    id: "thin-floorplan",
    label: "Thin floor plan (dims on sheet)",
    href: "/samples/thin-floorplan.pdf",
  },
  {
    id: "747-villa",
    label: "747 Villa (PDF)",
    href: "/samples/747-villa.pdf",
  },
  {
    id: "dogtrot",
    label: "Dogtrot (PDF)",
    href: "/samples/dogtrot-floorplan.pdf",
  },
];
