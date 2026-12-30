import { z } from "zod";
import { CLAUSE, type CheckId } from "../lib/sans/clauses";
import {
  glazingAssessment, glazingPercent, MAX_GLAZING_PERCENT, plausibleWindowMetres, windowArea,
} from "../lib/sans/fenestration";
import { conflictingWindows } from "../lib/sans/observations";
import { MAX_RISER_MM, MIN_GOING_MM, plausibleStairMm, stairAssessment } from "../lib/sans/stairs";

export const notice = "Pre-submission aid only. This is not sign-off or municipal approval.";
const label = z.string().trim().max(100).optional().describe("Unique name from the drawing.");
const measurement = z.number().nullish();
const flight = z.strictObject({ label, riserMm: measurement, goingMm: measurement });
const windowInput = z.strictObject({
  type: label, widthMm: measurement, heightMm: measurement, quantity: measurement,
});
const storey = z.strictObject({
  label,
  nettFloorM2: measurement,
  glazedM2: measurement,
  windows: z.array(windowInput).max(500).optional(),
});
export const stairsInput = z.strictObject({ flights: z.array(flight).min(1).max(100) });
export const glazingInput = z.strictObject({ storeys: z.array(storey).min(1).max(100) });

type Row = {
  inputs: { label?: string };
  status: "pass" | "fail" | "review";
  calculation: string | null;
  adjustment: string | null;
};

function result(id: CheckId, rows: Row[], limit: string, notChecked: string) {
  const status = rows.some(row => row.status === "fail") ? "fail"
    : rows.some(row => row.status === "review") ? "review" : "pass";
  const clause = CLAUSE[id];
  const text = [
    `${status.toUpperCase()} · ${clause} · ${limit}`,
    ...rows.map(({ inputs, status, calculation, adjustment }, i) =>
      [`${inputs.label || `Item ${i + 1}`} (${status})`, calculation, adjustment].filter(Boolean).join(" · ")),
    `Not checked — ${notChecked}`,
    notice,
  ].join("\n");
  return { text, data: { id, status, clause, limit, rows, notChecked, notice } };
}

function review(inputs: Row["inputs"], adjustment: string): Row {
  return { inputs, status: "review", calculation: null, adjustment };
}

function key(value?: string) {
  return value?.replace(/\s+/g, " ").toLowerCase();
}

function uniqueLabel(item: Row["inputs"], items: Row["inputs"][]) {
  return item.label && items.filter(other => key(other.label) === key(item.label)).length === 1;
}

export const stairLimit = `riser ≤ ${MAX_RISER_MM} mm, going ≥ ${MIN_GOING_MM} mm`;
export const stairScope = "All other Part M provisions, including width, headroom, landings and handrails.";

export function checkStairs({ flights }: z.infer<typeof stairsInput>) {
  const rows = flights.map(inputs => {
    if (!uniqueLabel(inputs, flights)) return review(inputs, "Give each flight a unique label.");
    const { riserMm, goingMm } = inputs;
    if (riserMm == null || goingMm == null) {
      const missing = [riserMm == null && "riser", goingMm == null && "going"].filter(Boolean);
      return review(inputs, `Confirm the ${missing.join(" and ")} in mm.`);
    }
    if (!plausibleStairMm(riserMm) || !plausibleStairMm(goingMm)) {
      return review(inputs, "Check the dimensions and units. Supply plausible stair sizes in mm.");
    }
    const { status, detail, cuts } = stairAssessment(riserMm, goingMm);
    return {
      inputs,
      status,
      calculation: detail,
      adjustment: status === "fail" ? `Change the stair — ${cuts.join(" and ")}.` : null,
    } satisfies Row;
  });
  return result("part-m", rows, stairLimit, stairScope);
}

export const glazingLimit = `glazing ≤ ${MAX_GLAZING_PERCENT}% of nett floor area per storey (deemed-to-satisfy)`;
export const glazingScope = "Schedule completeness, actual pane geometry and SANS 204 performance.";

function readUnit(unit: z.infer<typeof windowInput>, storey?: string) {
  const { type, widthMm, heightMm, quantity } = unit;
  if (!type || widthMm == null || heightMm == null || quantity == null) return;
  const widthM = widthMm / 1000;
  const heightM = heightMm / 1000;
  if (!plausibleWindowMetres(widthM) || !plausibleWindowMetres(heightM) ||
      !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10_000) return;
  return { type: type.toUpperCase(), widthM, heightM, qty: quantity, storey, quote: "" };
}

// Sanity guards on the supplied units, not additional compliance limits.
function plausibleArea(value: number) {
  return Number.isFinite(value) && value >= 0.01 && value <= 1_000_000;
}

export function checkGlazing({ storeys }: z.infer<typeof glazingInput>) {
  const schedules = storeys.map(s => s.windows?.map(unit => readUnit(unit, s.label)) ?? []);
  const conflicts = new Set(conflictingWindows(schedules.flat().filter(unit => unit !== undefined)));
  const rows = storeys.map((inputs, index) => {
    const { nettFloorM2, glazedM2, windows } = inputs;
    if (!uniqueLabel(inputs, storeys)) return review(inputs, "Give each storey a unique label.");
    if (nettFloorM2 == null || !plausibleArea(nettFloorM2)) {
      return review(inputs, "Confirm a positive, plausible nett floor area in m².");
    }
    if ((windows !== undefined) === (glazedM2 != null) || windows?.length === 0) {
      return review(inputs, "Supply either one glazed area in m² or a complete window list.");
    }
    const units = schedules[index].filter(unit => unit !== undefined);
    if (units.length !== (windows?.length ?? 0)) {
      return review(inputs, "Confirm every type, width and height in mm, and positive whole quantity.");
    }
    if (new Set(units.map(u => key(u.type))).size !== units.length ||
        units.some(u => conflicts.has(u.type))) {
      return review(inputs, "Resolve repeated or conflicting types. Use one quantity per type per storey.");
    }

    const areas = units.map(u => windowArea(u.widthM, u.heightM, u.qty));
    const total = glazedM2 ?? areas.reduce((sum, area) => sum.plus(area));
    const areaM2 = Number(total);
    if (!plausibleArea(areaM2)) return review(inputs, "Confirm a positive, plausible glazed area in m².");
    const percent = glazingPercent(total, nettFloorM2);
    const { status, cutM2 } = glazingAssessment(percent, nettFloorM2);
    const terms = units.map(u => `${u.type} (${u.qty} × ${u.widthM} m × ${u.heightM} m)`);
    const working = terms.length ? `${terms.join(" + ")} = ${areaM2} m². ` : "";
    const shown = percent.toSignificantDigits(10).toNumber();
    const display = shown === MAX_GLAZING_PERCENT && status === "fail"
      ? `>${MAX_GLAZING_PERCENT}%` : `${shown}%`;
    return {
      inputs, status, glazedM2: areaM2, percentage: percent.toNumber(), cutM2,
      calculation: `${working}${areaM2} m² ÷ ${nettFloorM2} m² × 100 → ${display}`,
      adjustment: status === "fail"
        ? `Outside the deemed-to-satisfy path. Cut ${cutM2} m² to reach ${MAX_GLAZING_PERCENT}% or use SANS 204.` : null,
    };
  });
  return result("xa-fenestration", rows, glazingLimit, glazingScope);
}
