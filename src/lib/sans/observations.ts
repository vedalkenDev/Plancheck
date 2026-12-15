import type { CheckEvidence, Observation } from "@/data/types";
import type { FenestrationReading, WindowUnit } from "./fenestration";
import type { WindowScheduleReading } from "./windows";

// A repeated schedule can be a second copy of the same information. Only an
// explicit quantity is counted. Incompatible entries require human resolution.
export function conflictingWindows(units: WindowUnit[]) {
  const sizes = new Map<string, string>();
  const quantities = new Map<string, number>();
  const conflicts = new Set<string>();
  for (const unit of units) {
    const key = `${unit.storey ?? ""}:${unit.type}`;
    const size = `${unit.widthM}x${unit.heightM}`;
    if ((sizes.has(unit.type) && sizes.get(unit.type) !== size) ||
        (quantities.has(key) && quantities.get(key) !== unit.qty)) {
      conflicts.add(unit.type);
    }
    sizes.set(unit.type, size);
    quantities.set(key, unit.qty);
  }
  return [...conflicts];
}

export function windowObservations(
  reading: WindowScheduleReading,
  units: WindowUnit[],
  conflicts: string[],
  evidence: CheckEvidence[],
): Observation[] {
  return units.map(({ type, widthM, heightM, storey, qty, quote }) => {
    const panes = reading.panes.filter((pane) => pane.type === type);
    const tag = new RegExp(`\\b${type}\\b`, "i");
    const sources = evidence.filter((item) =>
      item.quote === quote || tag.test(item.quote) || panes.some((pane) => pane.quote === item.quote));
    return {
      label: [storey, type].filter(Boolean).join(" "),
      printed: `${qty} × ${Math.round(widthM * 1000)} × ${Math.round(heightM * 1000)} mm`,
      status: conflicts.includes(type) ? "review" : panes.length ? "pass" : "fail",
      evidence: sources,
    };
  });
}

export function storeyObservations(reading: FenestrationReading): Observation[] {
  return reading.storeys.map((row) => {
    const terms = reading.units
      .filter((unit) => unit.storey === row.storey || (row.storey === "All" && !unit.storey))
      .map((unit) => `${unit.type} (${unit.qty} × ${unit.widthM} m × ${unit.heightM} m)`);
    const area = terms.length ? `${terms.join(" + ")} = ${row.glazedM2} m²` : undefined;
    return {
      label: row.storey,
      printed: row.printedPercent === undefined ? undefined : `${row.printedPercent}%`,
      calculated: row.measuredPercent !== undefined
        ? `${area}\n${row.glazedM2} m² ÷ ${row.floorM2} m² × 100 = ${row.measuredPercent}%`
        : area,
    };
  });
}
