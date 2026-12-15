export type EvidenceRegion = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type CheckEvidence = {
  confidence?: number;
  page?: number;
  region?: EvidenceRegion;
  source?: "vector" | "ocr";
  quote: string;
};

export type CheckHow = "measured" | "notes";

export type Observation = {
  label: string;
  printed?: string;
  calculated?: string;
  status?: "pass" | "fail" | "review";
  evidence?: CheckEvidence[];
};

export type Check = {
  id: string;
  part: string;
  check: string;
  detail: string;
  clause?: string;
  how?: CheckHow;
  evidence?: CheckEvidence[];
  observations?: Observation[];
};

export type PassedCheck = Check & { status: "pass" };
export type FailedCheck = Check & { status: "fail"; adjust: string };
export type ReviewCheck = Check & { status: "review"; adjust: string };

export type AuditSample = {
  id: string;
  slug: string;
  label: string;
  fileStem: string;
  project: string;
  erf: string | null;
  address: string;
  occupancy: string;
  occupancyNote: string;
  verdict: string;
  passed: PassedCheck[];
  failed: FailedCheck[];
  review?: ReviewCheck[];
  warnings?: string[];
  format?: "pdf";
};

export type SampleDrawing = {
  id: string;
  label: string;
  href: string;
};
