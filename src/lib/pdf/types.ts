import type { CheckEvidence } from "@/data/types";

export type DrawingText = Omit<CheckEvidence, "quote"> & {
  kind: "text";
  value: string;
  x?: number;
  y?: number;
  height?: number;
  width?: number;
};

export type Point = {
  x: number;
  y: number;
};

export type GeomEntity =
  | { kind: "line"; a: Point; b: Point }
  | { kind: "polyline"; closed: boolean; points: Point[]; fill?: boolean }
  | { kind: "text"; p: Point; height: number; value: string; width?: number };

export type DrawingSheet = {
  safeForNotes?: boolean;
  ocrFailed?: boolean;
  name: string;
  geometry: GeomEntity[];
  texts: DrawingText[];
  strings: string[];
  width?: number;
  height?: number;
};

export type DrawingExtract = {
  format: "pdf";
  texts: DrawingText[];
  strings: string[];
  entityCounts: Record<string, number>;
  geometry: GeomEntity[];
  sheets: DrawingSheet[];
  pageWidth?: number;
  pageHeight?: number;
  ocr?: boolean;
};
