import { drawingNote, parkingCheck, scheduleInDoubt } from "./drawing-notes";
import { conflictingWindows, storeyObservations, windowObservations } from "./observations";
import { evidenceIndex, sourceOf } from "@/lib/pdf/evidence";
import type { CheckEvidence, Observation, CheckHow, FailedCheck, PassedCheck, ReviewCheck } from "@/data/types";
import type { DrawingExtract, DrawingSheet } from "@/lib/pdf/types";
import {
  describeCut,
  floorAreas,
  findWindowTypes,
  type FenestrationReading,
  suggestGlazingCuts,
  type StoreyFenestration,
} from "@/lib/sans/fenestration";
import { needsFirePartT, occupancyFromText } from "@/lib/sans/occupancy";
import { MAX_RISER_MM, MIN_GOING_MM, readStairNotes } from "@/lib/sans/stairs";
import type { SheetMeasure } from "@/lib/sans/sheet";
import {
  describePanes,
  readWindowSchedule,
  typeSpan,
} from "@/lib/sans/windows";

const ADDRESS =
  /\b(\d{1,5})\s+([A-Za-z][A-Za-z]+(?:\s+[A-Za-z][A-Za-z]+){0,3}\s+(?:Road|Rd|Drive|Dr|Street|St|Avenue|Ave|Lane|Ln|Way|Crescent|Close))\b/gi;
const FENESTRATION = /fenestr|glaz|window|l\/g|xa\s*4|sans 204|not required/i;
const FIRE_NOTES =
  /\bpart\s*t\b|fire[\s-]*protect|fire escape|hose\s*reel|emergency exit/i;

export type AuditContext = {
  filename: string;
  extract: DrawingExtract;
  blob: string;
  occupancy: string;
  occupancyNote: string;
  addresses: { number: string; street: string; full: string }[];
  sources: { page: DrawingSheet | DrawingExtract; measurements: SheetMeasure }[];
  windows: SheetMeasure["windows"];
  fenestration: FenestrationReading;
};

export type RuleResult =
  | { status: "skip" }
  | {
      status: "pass";
      detail: string;
      how?: CheckHow;
      evidence?: CheckEvidence[];
      observations?: Observation[];
    }
  | {
      status: "fail" | "review";
      detail: string;
      adjust: string;
      how?: CheckHow;
      evidence?: CheckEvidence[];
      observations?: Observation[];
    };

type Rule = {
  id: string;
  part: string;
  check: string;
  run: (ctx: AuditContext) => RuleResult;
};

/** Drawing-rule index. Not the book. */
const CLAUSE: Record<string, string> = {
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
};

export const SANS_RULES: Rule[] = [
  {
    id: "readable-text",
    part: "A",
    check: "Readable drawing text",
    run: (ctx) => {
      if (ctx.extract.strings.length >= 5) {
        return { status: "skip" };
      }
      return {
        status: "review",
        detail: "Very little readable title or note text on this drawing",
        adjust:
          "Export the drawing from your CAD software and upload that so Plancheck can read titles, notes, and schedules.",
      };
    },
  },
  {
    id: "occupancy",
    part: "A",
    check: "Occupancy",
    run: (ctx) => {
      if (ctx.occupancy === "—") {
        return {
          status: "fail",
          detail: "Occupancy class not found",
          adjust:
            "Mark the occupancy on the titleblock (for example H4 dwelling or G1 offices).",
        };
      }
      return {
        status: "pass",
        detail: `${ctx.occupancy} · ${ctx.occupancyNote}`,
        evidence: quotes(ctx, new RegExp(`\\b${ctx.occupancy}\\b`, "i")),
      };
    },
  },
  {
    id: "address",
    part: "A",
    check: "Street address",
    run: (ctx) => {
      if (ctx.addresses.length === 0) {
        return {
          status: "fail",
          detail: "No street address found",
          adjust:
            "Put one consistent address on the titleblock, application, and drawings.",
        };
      }
      const streets = new Map<string, Set<string>>();
      for (const item of ctx.addresses) {
        const key = item.street.toLowerCase();
        const set = streets.get(key) ?? new Set<string>();
        set.add(item.number);
        streets.set(key, set);
      }
      const conflict = [...streets.entries()].find(([, numbers]) => numbers.size > 1);
      if (conflict) {
        const [street, numbers] = conflict;
        const label = `${[...numbers].join(" vs ")} ${titleStreet(street)}`;
        return {
          status: "fail",
          detail: label,
          adjust: `Resolve ${label} across titleblock, application, and drawings so the address is consistent.`,
          evidence: ctx.addresses.map((item) => ({ quote: item.full })),
        };
      }
      return {
        status: "pass",
        detail: ctx.addresses[0].full,
        evidence: [{ quote: ctx.addresses[0].full }],
      };
    },
  },
  {
    id: "titleblocks",
    part: "A",
    check: "Titleblocks",
    run: (ctx) => {
      const titles = ctx.extract.texts.filter((line) =>
        /proposed|titleblock|title block/i.test(line.value),
      );
      const unique = [...new Set(titles.map((line) => line.value.toLowerCase()))];
      if (unique.length > 1) {
        return {
          status: "fail",
          detail: "More than one project title on the set",
          adjust: "Replace leftover titleblocks so every sheet matches this project.",
          evidence: titles.map((line) => ({
            quote: line.value,
          })),
        };
      }
      if (!titles.length) {
        return {
          status: "review",
          detail: "No project title could be identified.",
          adjust: "Check the titleblocks for a consistent project name.",
        };
      }
      return {
        status: "pass",
        detail: "One project title found",
        evidence: [{ quote: titles[0].value }],
      };
    },
  },
  {
    id: "xa-fenestration",
    part: "XA",
    check: "XA fenestration",
    run: (ctx) => xaFenestration(ctx),
  },
  {
    id: "window-schedule",
    part: "N",
    check: "Window schedule",
    run: (ctx) => partNWindows(ctx),
  },
  {
    id: "part-r",
    part: "R",
    check: "Stormwater",
    run: (ctx) => drawingNote(ctx, {
      match: /\b(?:soak\s*pit|storm\s*water|part\s*r)\b/i,
      supports: /\b(?:soak\s*pit|drain(?:age)?|outfall|attenuation|discharge|retention|channel|connection)\b/i,
      detail: "Stormwater provision noted",
      adjust: "Confirm the stormwater route and disposal point on the drawing.",
      missing: {
        status: "fail", detail: "Stormwater / soakpit missing",
        adjust: "Add Part R stormwater / soakpit information to the set.",
      },
    }),
  },
  {
    id: "part-m",
    part: "M",
    check: "Stairs",
    run: (ctx) => partMStairs(ctx),
  },
  {
    id: "part-d",
    part: "D",
    check: "Pool enclosure",
    run: (ctx) => {
      if (!/pool|swimming/i.test(ctx.blob)) {
        return { status: "skip" };
      }
      const pools = ctx.sources.filter(({ page }) =>
        page.strings.some((line) => /pool|swimming/i.test(line)));
      const observations: Observation[] = pools.map(({ page, measurements }, index) => {
        const lines = page.texts.filter((line) => /pool|swimming|enclos|fence|barrier|gate|self[-\s]?clos|100\s*mm/i.test(line.value));
        const notes = lines.map((line) => line.value).join("\n");
        const barrier = measurements.poolBarrierMm;
        const height = barrier && barrier.value >= 1200;
        const complete = height && /enclos/i.test(notes) && /100\s*mm/i.test(notes) && /self[-\s]?clos/i.test(notes);
        return {
          label: pools.length > 1 ? `Pool notes ${index + 1}` : "Pool notes",
          status: complete ? "pass" : "fail",
          printed: notes,
          evidence: lines.map(sourceOf),
        };
      });
      const evidence = observations.flatMap((item) => item.evidence ?? []);
      if (observations.length && observations.every((item) => item.status === "pass")) {
        return {
          status: "pass",
          detail: "Part D enclosure noted (≥1.2 m / 100 mm / self-closing gate)",
          how: "measured", evidence, observations,
        };
      }
      return {
        status: observations.some((item) => item.status === "pass") ? "review" : "fail",
        detail: "Part D enclosure information incomplete on the pool sheets",
        adjust:
          "Add a Part D pool enclosure: barrier at least 1.2 m high, openings not more than 100 mm, and a self-closing / self-latching gate.",
        evidence,
        observations,
      };
    },
  },
  {
    id: "part-k",
    part: "K",
    check: "Walls",
    run: (ctx) => drawingNote(ctx, {
      match: /\b(?:part\s*k|boundary wall)\b/i,
      supports: /boundary wall/i, detail: "Boundary wall noted",
      adjust: "Confirm the boundary wall details on the drawing.",
    }),
  },
  {
    id: "part-s",
    part: "S",
    check: "Disabled access",
    run: (ctx) => drawingNote(ctx, {
      match: /\b(?:part\s*s|disabled|accessible|accessibility|ramp|wheelchair)\b/i,
      supports: /ramp|wheelchair access|accessible (?:route|toilet|entrance|parking)|disabled access/i,
      detail: "Access notes found",
      adjust: "Confirm the accessible route and facilities shown on the drawing.",
    }),
  },
  {
    id: "part-t",
    part: "T",
    check: "Fire protection",
    run: (ctx) => drawingNote(ctx, {
      match: FIRE_NOTES,
      supports: /fire[\s-]*protection notes|fire escape|hose\s*reel|emergency exit/i,
      detail: "Fire notes found",
      adjust: "Verify the fire protection and escape provisions against the original sheet.",
      missing: needsFirePartT(ctx.occupancy) ? {
        status: "fail", detail: "Part T fire notes not found",
        adjust: "Add Part T fire protection / escape notes required for this occupancy.",
      } : undefined,
    }),
  },
  {
    id: "part-o",
    part: "O",
    check: "Lighting",
    run: (ctx) => drawingNote(ctx, {
      match: /\blighting\b/i,
      supports: /\d+(?:\.\d+)?\s*w\s*\/\s*m(?:²|2)|lighting under cap/i,
      measured: /(\d+(?:\.\d+)?)\s*w\s*\/\s*m(?:²|2)/i,
      adjust: "Confirm the lighting power density in W/m².",
    }),
  },
  {
    id: "parking",
    part: "Zoning",
    check: "Parking",
    run: parkingCheck,
  },
  {
    id: "coverage",
    part: "Zoning",
    check: "Coverage",
    run: (ctx) => drawingNote(ctx, {
      match: /\bcoverage\b/i, supports: /(?:under|within|below)\s+(?:the\s+)?(?:limit|\d+(?:\.\d+)?\s*%)/i,
      measured: /coverage[^%\d]*(\d+(?:\.\d+)?)\s*%/i,
      adjust: "Compare the proposed coverage with the permitted limit.",
    }),
  },
  {
    id: "site-area",
    part: "A",
    check: "Site area",
    run: (ctx) => drawingNote(ctx, {
      match: /\bsite\s*area\b/i,
      supports: /site\s*area\s*[:=]?\s*[1-9]\d*(?:\.\d+)?\s*m(?:²|2)/i,
      measured: /site\s*area\s*[:=]?\s*(\d+(?:\.\d+)?)\s*m(?:²|2)/i,
      adjust: "Confirm the site area in square metres on the titleblock.",
    }),
  },
  {
    id: "signatures",
    part: "A19",
    check: "Signatures",
    run: (ctx) => {
      const sigLines = ctx.extract.texts.filter((line) =>
        /signatur|signed|competent person|owner signature/i.test(line.value),
      );
      const named = sigLines.some((line) => hasSignedName(line.value));
      if (named && !/blank|unsigned/i.test(ctx.blob)) {
        return {
          status: "pass",
          detail: "Name found near signature fields",
          evidence: sigLines.map((line) => ({
            quote: line.value,
          })),
        };
      }
      return {
        status: "fail",
        detail: sigLines.length ? "Blank" : "Not found on the drawing",
        adjust: "Obtain owner and competent-person signatures.",
        evidence: sigLines.map((line) => ({
          quote: line.value,
        })),
      };
    },
  },
  {
    id: "eng-packs",
    part: "A19",
    check: "Engineering packs",
    run: (ctx) => drawingNote(ctx, {
      match: /engineer/i, supports: /\battached\b/i,
      pending: /\b(?:to attach|outstanding|to follow|to submit|not attached)\b/i,
      detail: "Engineering packs marked attached",
      adjust: "Confirm the engineering packs are attached to this submission.",
    }),
  },
];

function partNWindows(ctx: AuditContext): RuleResult {
  const reading = readWindowSchedule(ctx.blob, ctx.windows, ctx.sources.map(({ page }) => page.strings.join("\n")));
  const hasWindows = /window|fenestr|glaz/i.test(ctx.blob) || ctx.windows.length > 0;
  const measured = reading.overall.length > 0 || reading.panes.length > 0;
  const evidence = quotes(
    ctx,
    /window schedule|W\d{1,2}|panes?|sashes?|fixed|openable|casement|\d+\s*[x×]\s*\d+/i,
  );

  const missingOverall = reading.types.filter((type) => !reading.overall.some((unit) => unit.type === type));
  const conflicts = conflictingWindows(ctx.windows);
  const missingTypes = new Set<string>();
  const observations = ctx.sources.flatMap(({ page, measurements }) => {
    const local = readWindowSchedule(page.strings.join("\n"), measurements.windows);
    for (const type of local.missingPaneTypes) missingTypes.add(type);
    return windowObservations(local, measurements.windows, conflicts, page.texts.map(sourceOf));
  });
  if (conflicts.length) {
    return {
      status: "review",
      detail: `Conflicting window schedule entries for ${conflicts.join(", ")}.`,
      adjust: "Confirm the dimensions and quantities for each type across the set.",
      evidence,
      observations,
      how: "measured",
    };
  }
  if (reading.overall.length && missingOverall.length) {
    return {
      status: "review",
      detail: `Overall sizes could not be confirmed for ${missingOverall.join(", ")}.`,
      adjust: "Check every named window type against the schedule before using its totals.",
      evidence,
      observations,
    };
  }
  const missing = [...missingTypes];
  if (scheduleInDoubt(ctx.extract.texts)) {
    return {
      status: "review", detail: "Window schedule could not be confirmed.",
      adjust: "Check the schedule and confirm each type and its pane dimensions.", evidence, observations,
    };
  }
  if (reading.overall.length && reading.panes.length && !missing.length) {
    return {
      status: "pass",
      detail: describePanes(reading),
      how: measured ? "measured" : "notes",
      evidence,
      observations,
    };
  }

  if (reading.overall.length && missing.length) {
    const span = typeSpan(missing);
    return {
      status: "fail",
      detail: `${span} overall sizes drawn, pane elevations missing`,
      adjust: `Add each pane width × height on the ${span} type elevation — overall size and every pane (fixed, openable, casement) in free space on the sheet.`,
      how: "measured",
      evidence,
      observations,
    };
  }

  if (reading.panes.length && !reading.overall.length) {
    return {
      status: "fail",
      detail: "Pane sizes found, overall type sizes missing",
      adjust:
        "Add the overall width × height on each window type elevation, next to the pane sizes.",
      how: "measured",
      evidence,
    };
  }

  if (reading.hasSchedule && reading.types.length && /unit sizes drawn/i.test(ctx.blob)) {
    return {
      status: "pass",
      detail: `${typeSpan(reading.types)} with unit sizes drawn`,
      evidence: quotes(ctx, /window schedule|W\d{1,2}/i),
    };
  }

  if (reading.hasSchedule) {
    return {
      status: "pass",
      detail: "Present",
      evidence: quotes(ctx, /window schedule/i),
    };
  }

  if (!hasWindows) {
    return { status: "skip" };
  }

  return {
    status: "fail",
    detail: "Window types and pane sizes not found",
    adjust:
      "Add a window schedule with type elevations — overall size and each pane — in free space on the sheet.",
  };
}

function partMStairs(ctx: AuditContext): RuleResult {
  const flights = stairReadings(ctx);
  const results = flights.map(({ stairs, hasStair }) => checkStair(stairs, hasStair));
  const observations: Observation[] = flights.map(({ stairs, evidence, label }, i) => {
    const sizes = [
      stairs.riserMm === undefined ? "" : `${stairs.riserMm} mm riser`,
      stairs.goingMm === undefined ? "" : `${stairs.goingMm} mm going`,
    ].filter(Boolean).join(", ");
    return {
      label: label || `Flight ${i + 1}`,
      status: results[i].status,
      evidence,
      ...(stairs.source === "plotted" ? { calculated: sizes } : { printed: sizes || undefined }),
    };
  });
  const evidence = flights.flatMap((flight) => flight.evidence);
  const unresolved = results.filter((row) => row.status !== "pass");
  const detail = results.flatMap((row, i) => {
    if (unresolved.length && row.status === "pass") return [];
    return [results.length > 1 ? `${observations[i].label} · ${row.detail}` : row.detail];
  }).join(" · ");
  if (unresolved.length) {
    return {
      status: unresolved.some((row) => row.status === "fail") ? "fail" : "review",
      detail,
      adjust: [...new Set(unresolved.map((row) => row.adjust))].join(" "),
      how: unresolved.some((row) => row.how === "measured") ? "measured" : "notes",
      evidence,
      observations: evidence.length ? observations : undefined,
    };
  }
  return { status: "pass", detail, how: "measured", evidence, observations };
}

function stairReadings(ctx: AuditContext) {
  const flights: {
    stairs: SheetMeasure["stairs"];
    hasStair: boolean;
    label?: string;
    evidence: CheckEvidence[];
  }[] = [];
  for (const { page, measurements } of ctx.sources) {
    const labels = page.texts.filter((text) => /stair|riser|going|tread/i.test(text.value));
    if (!labels.length) continue;
    const before = flights.length;
    for (const text of labels) {
      for (const fragment of text.value.split(/(?=\bstairs?\b)/i)) {
        const label = fragment.match(/\bstairs?\s+(?:[A-Z]\d*|\d+)\b(?!\s*mm)/i)?.[0];
        const notes = readStairNotes(fragment);
        if (label && !notes.length) {
          // A named flight without a reading cannot inherit another flight's dimensions.
          flights.push({ label, stairs: { source: "label" }, hasStair: true, evidence: [sourceOf(text)] });
        }
        for (const note of notes) {
          flights.push({
            label,
            stairs: { ...note, source: "label" },
            hasStair: true,
            evidence: [sourceOf(text)],
          });
        }
      }
    }
    if (flights.length > before) continue;
    const { stairs } = measurements;
    const evidence = page.texts.filter((text) => labels.includes(text) ||
      [stairs.riserMm, stairs.goingMm].some((mm) => mm !== undefined && text.value.trim() === String(mm)));
    flights.push({ stairs, hasStair: true, evidence: evidence.map(sourceOf) });
  }
  if (!flights.length) {
    flights.push({ stairs: { source: "label" }, hasStair: false, evidence: [] });
  }
  return flights;
}

function checkStair(
  stairs: SheetMeasure["stairs"],
  hasStair: boolean,
): Exclude<RuleResult, { status: "skip" }> {
  if (stairs.riserMm !== undefined && stairs.goingMm !== undefined) {
    const detail = `${stairs.riserMm} mm riser, ${stairs.goingMm} mm going`;
    const cuts: string[] = [];
    if (stairs.riserMm > MAX_RISER_MM) {
      cuts.push(`reduce the riser from ${stairs.riserMm} mm to ${MAX_RISER_MM} mm`);
    }
    if (stairs.goingMm < MIN_GOING_MM) {
      cuts.push(
        `increase the going from ${stairs.goingMm} mm to ${MIN_GOING_MM} mm`,
      );
    }
    if (!cuts.length) {
      return { status: "pass", detail, how: "measured" };
    }
    return {
      status: "fail",
      detail: `${detail} outside Part M (${MAX_RISER_MM} mm max riser, ${MIN_GOING_MM} mm min going)`,
      adjust: `Change the stair: ${cuts.join(" and ")}.`,
      how: "measured",
    };
  }

  if (hasStair || stairs.riserMm !== undefined || stairs.goingMm !== undefined) {
    const missing = [
      stairs.riserMm === undefined ? "riser" : null,
      stairs.goingMm === undefined ? "going" : null,
    ]
      .filter((item): item is string => item !== null)
      .join(" and ");
    return {
      status: stairs.riserMm === undefined && stairs.goingMm === undefined ? "fail" : "review",
      detail:
        stairs.riserMm === undefined && stairs.goingMm === undefined
          ? "Stair dims missing"
          : `${missing} missing`,
      adjust: `Dimension the stair ${missing} in millimetres on the drawings (riser ≤ ${MAX_RISER_MM} mm, going ≥ ${MIN_GOING_MM} mm).`,
      how: stairs.riserMm !== undefined || stairs.goingMm !== undefined ? "measured" : "notes",
    };
  }

  return {
    status: "review",
    detail: "Confirm whether the project includes stairs",
    adjust: `If present, dimension stairs to Part M on the drawings: riser ≤ ${MAX_RISER_MM} mm and going ≥ ${MIN_GOING_MM} mm.`,
  };
}

function xaFenestration(ctx: AuditContext): RuleResult {
  const reading = ctx.fenestration;
  const storeys = reading.storeys;
  const mentionsXa = /xa/i.test(ctx.blob);
  const mentions204 = /sans\s*204/i.test(ctx.blob);
  const usedTwenty =
    /under\s*20|below\s*20|less than\s*20/i.test(ctx.blob) &&
    /not required/i.test(ctx.blob);
  const evidence = [
    ...quotes(ctx, FENESTRATION),
    ...quotes(ctx, /nett?\s*floor|floor\s*area|NFA|\bW\d{1,2}\b|\d+\s*[×x]\s*\d+/i),
  ];
  const conflicts = conflictingWindows(reading.units);
  const floors = storeys.filter((row) => row.conflictingPercent || floorAreas(ctx.blob, row.storey).length > 1);
  if (conflicts.length || floors.length) {
    return {
      status: "review",
      detail: `Conflicting XA inputs for ${[...conflicts, ...floors.map((row) => row.storey)].join(", ")}.`,
      adjust: "Reconcile the window schedule and nett floor areas before calculating glazing.",
      evidence,
    };
  }
  const observations = storeyObservations(reading);
  const unsized = findWindowTypes(ctx.blob).filter((type) => !reading.units.some((unit) => unit.type === type));
  if (reading.units.length && unsized.length) {
    return {
      status: "review",
      detail: `XA calculation incomplete. Missing overall sizes for ${unsized.join(", ")}.`,
      adjust: "Confirm dimensions and quantities for every listed window type.",
      evidence,
    };
  }
  const incomplete = storeys.filter((row) => row.glazedM2 !== undefined && row.measuredPercent === undefined);
  if (reading.units.some((unit) => !unit.storey) || incomplete.length) {
    return {
      status: "review",
      detail: "Window sizes found, but a storey or its nett floor area could not be verified.",
      adjust: "Match each schedule entry to a storey and confirm the nett floor area for that storey.",
      how: "measured",
      evidence,
      observations,
    };
  }
  const over = storeys.filter((row) => (effectivePercent(row) ?? 0) > 15);
  const mismatched = storeys.filter(printedDisagrees);

  if (over.length) {
    if (mentions204 && !mismatched.length && !usedTwenty && !/not required/i.test(ctx.blob)) {
      return {
        status: "pass",
        detail: `${over.map((row) => `${row.storey} ${showPercent(row)}%`).join(", ")} — SANS 204 noted`,
        how: reading.measured ? "measured" : undefined,
        evidence,
        observations,
      };
    }
    const cuts = over
      .map((row) => suggestGlazingCuts(row, reading.units) || describeCut(row))
      .filter(Boolean);
    const listing = over.map((row) => `${row.storey} ${showPercent(row)}%`).join(" and ");
    const measuredNote = reading.measured
      ? mismatched.length
        ? ` XA notes print ${printedList(mismatched)}; schedule measures ${measuredList(mismatched)}.`
        : " Measured from the window schedule."
      : "";
    return {
      status: "fail",
      detail: `${listing} exceed 15%. SANS 204 required.${measuredNote}`,
      adjust: xaAdjust(cuts, reading.measured, mismatched.length > 0),
      how: reading.measured ? "measured" : undefined,
      evidence,
      observations,
    };
  }

  if (mismatched.length) {
    return {
      status: "fail",
      detail: `XA notes print ${printedList(mismatched)}; schedule measures ${measuredList(mismatched)}.`,
      adjust:
        "Correct the XA percentages on the sheet to the window-schedule measurement. Do not lodge a titleblock figure that disagrees with the schedule.",
      how: "measured",
      evidence,
      observations,
    };
  }

  const hasPercent = storeys.some((row) => effectivePercent(row) !== undefined);
  if ((mentionsXa || /fenestr/i.test(ctx.blob)) && !hasPercent) {
    return {
      status: "fail",
      detail: "Fenestration % missing",
      adjust:
        "Complete XA 4.4.4 with fenestration percentages per storey (glazed area ÷ nett floor). If a storey is over 15%, SANS 204 is required.",
      evidence,
      observations,
    };
  }

  if (!mentionsXa && !/fenestr|glaz/i.test(ctx.blob) && !reading.measured) {
    return {
      status: "fail",
      detail: "Not found on the drawing",
      adjust:
        "Add fenestration percentages per storey on the XA sheet. If they exceed 15% of nett floor, SANS 204 is required.",
    };
  }

  if (usedTwenty) {
    return {
      status: "fail",
      detail: "XA marked not required using a 20% threshold",
      adjust:
        "Use 15% of nett floor per storey. Over 15% is SANS 204 — never “under 20% so XA not required.”",
      evidence,
      observations,
    };
  }

  return {
    status: "pass",
    detail: hasPercent
      ? `${storeys
          .filter((row) => effectivePercent(row) !== undefined)
          .map((row) => `${row.storey} ${showPercent(row)}%`)
          .join(", ")}${reading.measured ? " measured from the window schedule" : ""}`
      : "Noted on the drawing (≤15% path)",
    how: reading.measured ? "measured" : undefined,
    evidence,
    observations,
  };
}

function effectivePercent(row: StoreyFenestration) {
  return row.measuredPercent ?? row.printedPercent;
}

function printedDisagrees(row: StoreyFenestration) {
  if (row.measuredPercent === undefined || row.printedPercent === undefined) {
    return false;
  }
  return Math.abs(row.measuredPercent - row.printedPercent) > 0.4;
}

function showPercent(row: StoreyFenestration) {
  const value = effectivePercent(row);
  return value === undefined ? "" : String(value);
}

function printedList(rows: StoreyFenestration[]) {
  return rows.map((row) => `${row.storey} ${row.printedPercent}%`).join(" / ");
}

function measuredList(rows: StoreyFenestration[]) {
  return rows.map((row) => `${row.storey} ${row.measuredPercent}%`).join(" / ");
}

function xaAdjust(cuts: string[], measured: boolean, mismatched: boolean) {
  const action = cuts.length
    ? `Apply SANS 204, or ${measured && cuts.some((cut) => cut.includes("×")) ? `remove ${cuts.join(" and ")}` : `cut about ${cuts.join(" and ")} of glazing`} to get each storey to 15% of nett floor.`
    : "Apply SANS 204, or reduce glazed area to 15% of nett floor per storey.";
  const extra = mismatched
    ? " Correct the XA notes to the measured percentages."
    : measured
      ? ""
      : " These percentages were read from the XA notes. Put overall width × height on each window type so Plancheck can measure glazed area.";
  return `${action} Do not treat “under 20%” as XA not required.${extra}`;
}

export function evaluateRules(ctx: AuditContext) {
  const passed: PassedCheck[] = [];
  const failed: FailedCheck[] = [];
  const review: ReviewCheck[] = [];
  const locate = evidenceIndex(ctx.extract.texts);

  // An unreadable sheet cannot substantiate claims about missing drawing content.
  const readable = Boolean(ctx.blob.trim());
  for (const rule of SANS_RULES) {
    if (!readable && rule.id !== "readable-text") continue;
    const result = rule.run(ctx);
    if (result.status === "skip") {
      continue;
    }
    const evidence = locate(result.evidence);
    if (result.status === "pass") {
      const check = {
        id: rule.id,
        part: rule.part,
        check: rule.check,
        detail: result.detail,
        clause: CLAUSE[rule.id],
        how: result.how ?? "notes",
        evidence,
        observations: result.observations,
      };
      if (evidence.some(item => item.source === "ocr" && (item.confidence ?? 100) < 70)) {
        review.push({
          ...check, status: "review",
          adjust: "Check the low-confidence OCR text against the original sheet before accepting this result.",
        });
      } else {
        passed.push({ ...check, status: "pass" });
      }
      continue;
    }
    const row = {
      id: rule.id,
      part: rule.part,
      check: rule.check,
      detail: result.detail,
      adjust: result.adjust,
      clause: CLAUSE[rule.id],
      how: result.how ?? "notes",
      evidence,
      observations: result.observations,
    };
    if (result.status === "review") {
      review.push({ ...row, status: "review" });
    } else {
      failed.push({ ...row, status: "fail" });
    }
  }

  return { passed, failed, review };
}

function quotes(ctx: AuditContext, pattern: RegExp) {
  return ctx.extract.texts
    .filter((line) => pattern.test(line.value))
    .map(sourceOf);
}

function hasSignedName(value: string) {
  if (/blank|unsigned|signature/i.test(value) && !/[A-Z][a-z]+\s+[A-Z][a-z]+/.test(value)) {
    return false;
  }
  const names = value.match(/\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/g) ?? [];
  return names.some(
    (name) => !/owner|signature|competent|person|blank/i.test(name),
  );
}

export function findAddresses(blob: string) {
  const found: { number: string; street: string; full: string }[] = [];
  for (const match of blob.matchAll(ADDRESS)) {
    found.push({
      number: match[1],
      street: match[2].replace(/\s+/g, " ").trim(),
      full: match[0].replace(/\s+/g, " ").trim(),
    });
  }
  return found;
}

function titleStreet(value: string) {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function occupancyOf(extract: DrawingExtract) {
  return occupancyFromText(extract.strings.join("\n"));
}
