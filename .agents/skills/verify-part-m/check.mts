import { auditFromDrawing } from "../../../src/lib/pdf/audit-from-drawing";
import type { DrawingSheet } from "../../../src/lib/pdf/types";

type Flight = { riser?: number; going?: number };
const flights: Flight[] = [];
for (const riser of [undefined, 199, 200, 201]) {
  for (const going of [undefined, 249, 250, 251]) flights.push({ riser, going });
}

function expected({ riser, going }: Flight) {
  if (riser === undefined && going === undefined) return "fail";
  if (riser === undefined || going === undefined) return "review";
  return riser <= 200 && going >= 250 ? "pass" : "fail";
}

let checked = 0;
function verify(sequence: Flight[]) {
  const notes = sequence.map(({ riser, going }, i) => [
    "Stair", "ABC"[i], riser && riser + "mm riser", going && going + "mm going",
  ].filter(Boolean).join(" "));
  const statuses = sequence.map(expected);
  const target = statuses.includes("fail") ? "fail" : statuses.includes("review") ? "review" : "pass";
  const layouts = sequence.length === 1 ? [[notes]] : [
    [[notes.join(" ")]], [notes], notes.map(note => [note]),
  ];
  for (const pages of layouts) {
    const sheets: DrawingSheet[] = pages.map((strings, i) => ({
      name: "Sheet " + (i + 1), strings, geometry: [],
      texts: strings.map(value => ({ kind: "text", page: i + 1, value })),
    }));
    const audit = auditFromDrawing("stairs.pdf", {
      format: "pdf", sheets, entityCounts: {}, geometry: [],
      texts: sheets.flatMap(sheet => sheet.texts),
      strings: pages.flat(),
    });
    const buckets = { pass: audit.passed, review: audit.review ?? [], fail: audit.failed };
    const rows = Object.entries(buckets).flatMap(([bucket, checks]) =>
      checks.filter(row => row.id === "part-m").map(row => ({
        bucket, status: row.status, observations: row.observations?.map(o => o.status),
      })));
    const [row] = rows;
    if (rows.length !== 1 || row.bucket !== target || row.status !== target ||
        row.observations?.length !== statuses.length ||
        statuses.some((status, i) => row.observations?.[i] !== status)) {
      throw new Error(JSON.stringify({ pages, target, statuses, rows }, null, 2));
    }
    checked++;
  }
}

function enumerate(prefix: Flight[], remaining: number) {
  if (!remaining) return verify(prefix);
  for (const flight of flights) enumerate([...prefix, flight], remaining - 1);
}
for (let size = 1; size <= 3; size++) enumerate([], size);
if (checked !== 13072) throw new Error("Incomplete enumeration: " + checked);
console.log("Part M passed all " + checked + " bounded audits.");
