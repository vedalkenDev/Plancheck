import assert from "node:assert/strict";
import test from "node:test";
import { glazingAssessment, glazingPercent, windowArea } from "./fenestration";
import { stairAssessment, plausibleStairMm } from "./stairs";

test("stair limits include the boundary, without rounding fractional millimetres", () => {
  assert.equal(stairAssessment(200, 250).status, "pass");
  assert.equal(stairAssessment(200.4, 249.9).cuts.length, 2);
  for (const mm of [NaN, Infinity, 0, -1, 0.2]) assert.equal(plausibleStairMm(mm), false);
});

test("XA tests decimal areas at full precision and reports the excess per floor", () => {
  const area = windowArea(1.1, 1.5, 10);
  assert.deepEqual(glazingAssessment(glazingPercent(area, 110), 110), { status: "pass", cutM2: 0 });
  assert.deepEqual(glazingAssessment(glazingPercent(15.004, 100), 100), { status: "fail", cutM2: 0.004 });
  assert.deepEqual(glazingAssessment(glazingPercent(15.004, 200), 200), { status: "pass", cutM2: 0 });
});
