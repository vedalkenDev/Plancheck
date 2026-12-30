/** Drawing-rule index. Not the book. */
export const CLAUSE = {
  "readable-text": "SANS 10400-A",
  occupancy: "SANS 10400-A",
  address: "Application",
  titleblocks: "SANS 10400-A",
  "xa-fenestration": "SANS 10400-XA 4.4.4",
  "window-schedule": "SANS 10400-N / A7",
  "part-r": "SANS 10400-R",
  "part-m": "SANS 10400-M",
  "part-d": "SANS 10400-D",
  "part-k": "SANS 10400-K",
  "part-s": "SANS 10400-S",
  "part-t": "SANS 10400-T",
  "part-o": "SANS 10400-XA",
  parking: "Zoning scheme",
  coverage: "Zoning scheme",
  "site-area": "SANS 10400-A",
  signatures: "Form 1 / A19",
  "eng-packs": "Form 1 / A19",
} as const;

export type CheckId = keyof typeof CLAUSE;
