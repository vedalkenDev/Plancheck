import { sourceOf } from "../pdf/evidence";
import type { DrawingText } from "../pdf/types";
import type { AuditContext, RuleResult } from "./rules";

const OMITTED = /\b(?:no|without|missing|omitted|absent|outstanding|pending|tbc|tbd|none|not|to follow|to submit|to attach|to be confirmed|to be provided|exceeds?|over limit)\b/i;
const HEADING = /^part\s*[krsto]$|^(?:storm\s*water|lighting|coverage|parking|site\s*area|fire protection|accessibility|engineering packs?)\s*[:.-]?$/i;

function uncertainNote(value: string) {
  return OMITTED.test(value);
}

type NoteRule = {
  match: RegExp;
  supports: RegExp;
  detail?: string;
  pending?: RegExp;
  adjust: string;
  missing?: RuleResult;
  measured?: RegExp;
};

// Classify within a clause, keeping the full PDF line for highlighting.
function matchingNotes(texts: DrawingText[], pattern: RegExp) {
  return texts.flatMap(text => text.value.split(/[;\n]|\s+\|\s+/).flatMap(clause =>
    pattern.test(clause) ? [{ value: clause.trim(), source: sourceOf(text) }] : []));
}

export function scheduleInDoubt(texts: DrawingText[]) {
  return matchingNotes(texts, /window schedule/i).some(note => uncertainNote(note.value));
}

export function drawingNote(ctx: AuditContext, rule: NoteRule): RuleResult {
  const notes = matchingNotes(ctx.extract.texts, rule.match);
  if (!notes.length) return rule.missing ?? { status: "skip" };
  const evidence = notes.map(note => note.source);
  const uncertain = notes.filter(note => uncertainNote(note.value));
  const supported = notes.filter(({ value }) =>
    !uncertainNote(value) && !HEADING.test(value) && rule.supports.test(value));
  if (!supported.length && notes.some(note => rule.pending?.test(note.value))) {
    return {
      status: "fail", detail: "To attach",
      adjust: "Attach the outstanding engineering packs to the submission.", evidence,
    };
  }
  const values = new Set<number>();
  for (const { value } of supported) {
    const match = rule.measured?.exec(value);
    if (match) values.add(Number(match[1]));
  }
  if (!supported.length || uncertain.length || values.size > 1) {
    const conflict = supported.length && (uncertain.length || values.size > 1);
    return {
      status: "review",
      detail: conflict ? "Conflicting drawing notes" : "The drawing notes do not confirm this check.",
      adjust: rule.adjust,
      evidence,
    };
  }
  return {
    status: "pass", detail: rule.detail || supported[0].value,
    how: values.size ? "measured" : "notes", evidence,
  };
}

function parkingCounts(value: string) {
  if (uncertainNote(value)) return;
  const counts = value.replace(/^.*?\bparking\b\s*:?\s*/i, "").trim();
  const pair = counts.match(/^(\d+)\s*\/\s*(\d+)(?:\s+bays)?$/i);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  const suffix = counts.match(/^(\d+)\s*(?:bays?\s+)?(provided|required)\s*(?:vs\.?|,|\/)?\s*(\d+)\s*(?:bays?\s+)?(provided|required)$/i);
  const prefix = counts.match(/^(provided|required)\s*:?\s*(\d+)\s*(?:vs\.?|,|\/)?\s*(provided|required)\s*:?\s*(\d+)$/i);
  if (!suffix && !prefix) return;
  const [first, left, second, right] = prefix
    ? [prefix[2], prefix[1], prefix[4], prefix[3]]
    : suffix!.slice(1);
  if (left.toLowerCase() === right.toLowerCase()) return;
  return /^provided$/i.test(left) ? [Number(first), Number(second)] : [Number(second), Number(first)];
}

export function parkingCheck(ctx: AuditContext): RuleResult {
  const notes = matchingNotes(ctx.extract.texts, /\bparking\b/i);
  if (!notes.length) return { status: "skip" };
  const evidence = notes.map(note => note.source);
  const counts = notes.filter(note => !HEADING.test(note.value)).map(note => parkingCounts(note.value));
  const pair = counts[0];
  if (!pair || !pair.every(Number.isSafeInteger) || counts.some(item => !item || item[0] !== pair[0] || item[1] !== pair[1])) {
    return {
      status: "review", detail: "Parking counts are incomplete or inconsistent.",
      adjust: "Confirm the number of bays provided and required across the set.", evidence,
    };
  }
  const [provided, required] = pair;
  const detail = `${provided} bays provided, ${required} required`;
  const missing = required - provided;
  if (missing > 0) {
    return {
      status: "fail", how: "measured", detail, evidence,
      adjust: `Show ${missing} more ${missing === 1 ? "bay" : "bays"} to meet the printed requirement.`,
    };
  }
  return { status: "pass", how: "measured", detail, evidence };
}
