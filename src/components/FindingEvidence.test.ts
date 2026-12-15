import assert from "node:assert/strict";
import { it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Check } from "@/data/types";
import { EvidenceContext, FindingEvidence } from "./FindingEvidence";

it("renders a source control per located quote and distinguishes calculated values from OCR", () => {
  const selected = { page: 2, source: "ocr" as const, quote: "Ground 10%" };
  const row: Check = {
    id: "xa", check: "Fenestration", part: "XA", detail: "Mismatch",
    evidence: [selected, { quote: "No location" }],
    observations: [{ label: "Ground", printed: "10%", calculated: "18%" }],
  };
  const html = renderToStaticMarkup(createElement(
    EvidenceContext.Provider,
    { value: { selected, select() {} } },
    createElement(FindingEvidence, { row }),
  ));
  assert.match(html, /Printed 10%/);
  assert.match(html, /Calculated 18%/);
  assert.match(html, /Sheet 2 · OCR/);
  assert.match(html, /aria-pressed="true"/);
  assert.equal(html.match(/<button/g)?.length, 1);
  assert.match(html, /No location/);
});

it("shows OCR confidence and the source sheets before opening a finding", () => {
  const row: Check = {
    id: "r", part: "R", check: "Stormwater", detail: "Conflict",
    evidence: [{ page: 1, quote: "Soakpit" }, { page: 2, quote: "Omitted", source: "ocr", confidence: 61.2 }],
  };
  const html = renderToStaticMarkup(createElement(EvidenceContext.Provider,
    { value: { selected: null, select() {} } }, createElement(FindingEvidence, { row })));
  assert.match(html.split("</summary>")[0], /Sheets 1, 2/);
  assert.match(html, /OCR 61%/);
});
