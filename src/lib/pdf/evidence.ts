import type { CheckEvidence, EvidenceRegion } from "@/data/types";
import type { DrawingText } from "./types";

/** Coordinates relative to the displayed page, including PDF rotation and crop. */
export function evidenceRegion(
  bounds: number[],
  width: number,
  height: number,
): EvidenceRegion | undefined {
  const [x1, y1, x2, y2] = bounds;
  const left = Math.max(0, Math.min(x1, x2) / width);
  const top = Math.max(0, Math.min(y1, y2) / height);
  const right = Math.min(1, Math.max(x1, x2) / width);
  const bottom = Math.min(1, Math.max(y1, y2) / height);
  if (!(right > left && bottom > top)) return undefined;
  return { left, top, width: right - left, height: bottom - top };
}

export function sourceOf(text: DrawingText): CheckEvidence {
  return { quote: text.value, page: text.page, region: text.region, source: text.source, confidence: text.confidence };
}

function normalize(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Resolve short rule excerpts against the original, non-deduplicated PDF lines. */
export function evidenceIndex(texts: DrawingText[]) {
  const lines = texts.map((text) => ({ text, key: normalize(text.value) }));
  const byQuote = new Map<string, DrawingText[]>();
  for (const { key, text } of lines) {
    const matches = byQuote.get(key) ?? [];
    matches.push(text);
    byQuote.set(key, matches);
  }
  return (items: CheckEvidence[] = []) => {
    const found = new Map<string, CheckEvidence>();
    function add(item: CheckEvidence) {
      const key = JSON.stringify([item.page, item.region, normalize(item.quote)]);
      if (!found.has(key)) found.set(key, item);
    }
    for (const item of items) {
      if (item.page) {
        add(item);
        continue;
      }
      const key = normalize(item.quote);
      const matches = byQuote.get(key) ?? lines.filter((line) => line.key.includes(key)).map((line) => line.text);
      if (!matches.length) add(item);
      for (const match of matches) add(sourceOf(match));
    }
    return [...found.values()];
  };
}
