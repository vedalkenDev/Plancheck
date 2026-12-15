"use client";

import { createContext, useContext } from "react";
import { LocateFixed } from "lucide-react";
import type { Check, CheckEvidence } from "@/data/types";
import { observationText, ocrLabel, sourceLabel } from "@/lib/checklist";

export const EvidenceContext = createContext<{
  selected: CheckEvidence | null;
  select: (item: CheckEvidence | null, group?: CheckEvidence[]) => void;
  group?: CheckEvidence[];
} | null>(null);

export function FindingEvidence({ row }: { row: Check }) {
  const viewer = useContext(EvidenceContext);
  const sources = row.evidence ?? [];
  const located = sources.filter(item => item.page);
  if (!sources.length && !row.observations?.length) return null;
  return (
    <details className="mt-1.5 text-xs leading-relaxed text-foreground">
      <summary className="cursor-pointer font-medium underline-offset-4 hover:underline">
        {row.observations?.some((item) => item.calculated) ? "Calculation and sources" : "Evidence"}
        {sources.length ? ` (${sources.length})` : ""}
        {located.length > 0 && <span className="ml-2 text-muted-foreground">{sourceLabel(row)}</span>}
      </summary>
      <div className="mt-2 space-y-2">
        {row.observations?.map((item, index) => (
          <p key={index} className="whitespace-pre-line">{observationText(item)}</p>
        ))}
        {sources.map((item, index) =>
          item.page && viewer ? (
            <button
              key={index}
              type="button"
              onClick={() => viewer.select(item, located)}
              aria-pressed={item === viewer.selected}
              className="block w-full rounded-md border p-2 text-left whitespace-normal hover:bg-muted aria-pressed:border-amber-500"
            >
              <span className="flex items-center gap-1 font-medium">
                <LocateFixed className="size-3.5" />
                Sheet {item.page}{item.source === "ocr" ? ` · ${ocrLabel(item)}` : ""}
              </span>
              <span className="block break-words text-muted-foreground">{item.quote}</span>
            </button>
          ) : <p key={index}>{item.quote}</p>
        )}
      </div>
    </details>
  );
}
