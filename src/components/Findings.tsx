import { useContext, useId, useState } from "react";
import { ChevronDown, LocateFixed } from "lucide-react";
import { EvidenceContext, FindingEvidence } from "./FindingEvidence";
import { Checkbox } from "./ui/checkbox";
import { RevisionPanel } from "./RevisionPanel";
import type { AuditSample, Check } from "@/data/types";
import type { Comparison } from "@/lib/revisions";
import { DISCLAIMER, ENGINE_NOTE, howLabel } from "@/lib/checklist";

function Locate({ row }: { row: Check }) {
  const viewer = useContext(EvidenceContext);
  const sources = row.evidence?.filter(source => source.page) ?? [];
  const firstFailure = row.observations?.find(item => item.status === "fail")?.evidence?.[0];
  const target = sources.find(item => item.page === firstFailure?.page && item.quote === firstFailure?.quote) ?? sources[0];
  if (!viewer || !target) return null;
  return <button type="button" className="flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 aria-pressed:ring-1"
    aria-pressed={!!viewer.selected && sources.includes(viewer.selected)}
    onClick={() => viewer.select(target, sources)}>
    <LocateFixed size={15}/>Show on sheet {target.page}
  </button>;
}

export function Findings({audit, comparison, done, setDone}: {
  audit: AuditSample;
  comparison?: Comparison;
  done: Record<string, boolean>;
  setDone: (value: Record<string, boolean>) => void;
}) {
  const warnings = audit.warnings ?? [];
  const review = audit.review ?? [];
  const listId = useId();
  const remaining = audit.failed.filter(row => !done[row.id]).length;
  const groups = [
    { label: "Failed", count: audit.failed.length, color: "bg-red-600 dark:bg-[#f48578]", rows: audit.failed },
    { label: "Review", count: review.length + warnings.length, color: "bg-amber-600 dark:bg-[#e5bc65]", rows: review },
    { label: "Passed", count: audit.passed.length, color: "bg-emerald-600 dark:bg-[#87c399]", rows: audit.passed },
  ];
  const [index, setIndex] = useState(() => Math.max(0, groups.findIndex(group => group.count)));
  const group = groups[index];
  const viewer = useContext(EvidenceContext);
  return (
    <section className="finding-list text-sm wrap-anywhere" aria-label="Findings">
      <div className="space-y-2 px-6 pt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-2xl font-medium tracking-[-.045em]">Findings</h2>
          <span className="technical-label text-[11px] text-muted-foreground">SANS 10400</span>
        </div>
        <details className="text-xs text-muted-foreground">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 pb-1 text-[13px]">{audit.verdict}<ChevronDown size={14}/></summary>
          <p className="my-2">{audit.project}<br/>{audit.address} {audit.erf}<br/>{audit.occupancy} · {audit.occupancyNote}</p>
          <p>{ENGINE_NOTE}</p>
        </details>
        {comparison && <RevisionPanel comparison={comparison}/>}
      </div>
      <div className="finding-tabs sticky top-0 z-10 mt-4 flex justify-between border-b bg-card px-6" role="group" aria-label="Filter findings">
        {groups.map(({label, count, color}, i) => (
          <button key={label} aria-pressed={i === index} onClick={event => {
            setIndex(i);
            viewer?.select(null);
            const panel = event.currentTarget.closest("fieldset");
            if (panel) panel.scrollTop = 0;
          }} className="flex items-center justify-center gap-2 border-b-2 border-transparent py-3 text-[13px] font-medium text-muted-foreground hover:text-foreground aria-pressed:border-foreground aria-pressed:text-foreground">
            <span className={`size-1.5 rounded-full ${color}`}/>{label}<span className="font-mono text-xs tabular-nums">{count}</span>
          </button>
        ))}
      </div>
      <div className="px-6" aria-live="polite">
        {index === 0 && group.count > 0 && <div className="flex items-center gap-3 pt-5 text-xs text-muted-foreground">
          <span className="max-w-1/2 tabular-nums">{remaining ? `${remaining} of ${group.count} fixes left` : "All marked done · Compare a revision to verify"}</span>
          <div className="flex flex-1 flex-wrap justify-end gap-1">
            {audit.failed.map((row, i) => (
              <a key={row.id} className="finding-link" data-done={!!done[row.id]} href={`#${listId}-${i}`}
                aria-label={`Jump to ${row.check}${done[row.id] ? ", marked done" : ""}`} title={row.check}
                onClick={event => {
                  event.preventDefault();
                  const target = document.getElementById(`${listId}-${i}`);
                  target?.focus({ preventScroll: true });
                  target?.scrollIntoView({ block: "start" });
                }}>
                {String(i + 1).padStart(2, "0")}
              </a>
            ))}
          </div>
        </div>}
        {!group.count && <p className="py-5 text-muted-foreground">{["No failed checks found.", "No items need further review.", "No passing checks yet."][index]}</p>}
        <ul key={group.label} className="divide-y">
          {index === 1 && warnings.map(warning => <li key={warning} className="py-4 text-amber-800 dark:text-amber-300">{warning}</li>)}
          {group.rows.map((row, i) => (
            <li key={row.id} id={`${listId}-${i}`} tabIndex={-1} className="finding-row py-5"
              data-located={!!viewer?.selected && row.evidence?.includes(viewer.selected)}>
              <p className="technical-label mb-1.5 text-[11px] text-muted-foreground">
                {String(i + 1).padStart(2, "0")} &nbsp; / &nbsp; PART {row.part}
              </p>
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <h3 className={`text-base font-semibold tracking-[-.02em] ${done[row.id] ? "text-muted-foreground line-through" : ""}`}>{row.check}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {howLabel(row)}
                  </p>
                </div>
                {row.status === "fail" && <label className="flex min-h-7 cursor-pointer items-center gap-2 text-xs font-medium">
                  <Checkbox checked={!!done[row.id]} aria-label={`Mark ${row.check} done`}
                    className="border-muted-foreground" onCheckedChange={value => setDone({...done,[row.id]:value === true})}/>
                  Done
                </label>}
              </div>
              <p className="mt-3 leading-[1.55] text-muted-foreground">{row.detail}</p>
              {"adjust" in row && row.adjust !== row.detail && <p className="mt-3 border-l-2 border-primary/65 bg-primary/5 px-3 py-2.5 leading-[1.55]">
                <strong className="mr-1.5 font-semibold">{row.status === "fail" ? "Fix" : "Verify"}</strong>{row.adjust}
              </p>}
              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 empty:hidden">
                <Locate row={row}/>
                <FindingEvidence row={row}/>
              </div>
            </li>
          ))}
        </ul>
        <p className="border-t py-4 text-xs text-muted-foreground">{DISCLAIMER}</p>
      </div>
    </section>
  );
}
