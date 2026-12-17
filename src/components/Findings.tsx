import { useContext, useId, useState } from "react";
import { ChevronDown, LocateFixed } from "lucide-react";
import { EvidenceContext, FindingEvidence } from "./FindingEvidence";
import { Checkbox } from "./ui/checkbox";
import { RevisionPanel } from "./RevisionPanel";
import type { AuditSample, Check } from "@/data/types";
import type { Comparison } from "@/lib/revisions";
import { DISCLAIMER, ENGINE_NOTE, howLabel } from "@/lib/checklist";

function evidenceFor(row: Check) {
  const sources = row.evidence?.filter(source => source.page) ?? [];
  const firstFailure = row.observations?.find(item => item.status === "fail")?.evidence?.[0];
  const target = sources.find(item => item.page === firstFailure?.page && item.quote === firstFailure?.quote) ?? sources[0];
  return { target, sources };
}

function Locate({ row }: { row: Check }) {
  const viewer = useContext(EvidenceContext);
  const { target, sources } = evidenceFor(row);
  if (!viewer || !target) return null;
  return <button type="button" className="flex items-center gap-1.5 min-h-9 text-[13px] font-medium text-primary underline-offset-4 hover:underline aria-pressed:underline"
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
          <span className="text-xs text-muted-foreground">SANS 10400</span>
        </div>
        <details className="text-xs text-muted-foreground">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 pb-1 text-[13px]">{audit.verdict}<ChevronDown size={14}/></summary>
          <p className="my-2">{audit.project}<br/>{audit.address} {audit.erf}<br/>{audit.occupancy} · {audit.occupancyNote}</p>
          <p>{ENGINE_NOTE}</p>
        </details>
        {comparison && <RevisionPanel comparison={comparison}/>}
      </div>
      <div className="sticky top-0 z-10 mt-3 border-b bg-card">
        <div className="finding-tabs flex justify-between" role="group" aria-label="Filter findings">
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
        {index === 0 && group.count > 0 && (
          <div className="flex items-center gap-3 border-t px-6 py-2 text-xs text-muted-foreground max-sm:px-4">
            <span role="status" className="tabular-nums">{remaining ? `${remaining} of ${group.count} fixes left` : "Compare a revision to verify fixes"}</span>
            <select aria-label="Jump to failed check" className="ml-auto h-9 w-28 cursor-pointer bg-card text-[13px] font-medium text-foreground"
              value="" onChange={event => {
                const i = Number(event.target.value);
                const row = audit.failed[i];
                if (!row) return;
                const { target, sources } = evidenceFor(row);
                viewer?.select(target ?? null, sources);
                const item = document.getElementById(`${listId}-${i}`);
                item?.focus({ preventScroll: true });
                item?.scrollIntoView({ block: "start" });
              }}>
              <option value="" disabled>Jump to fix</option>
              {audit.failed.map((row, i) => (
                <option key={row.id} value={i}>
                  {String(i+1).padStart(2, "0")} · {row.check}{done[row.id] ? " · Done" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="px-6">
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
                  <h3 className={`text-lg font-semibold tracking-[-.025em] ${done[row.id] ? "text-muted-foreground line-through" : ""}`}>{row.check}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {howLabel(row)}
                  </p>
                </div>
                {row.status === "fail" && <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
                  <Checkbox checked={!!done[row.id]} aria-label={`Mark ${row.check} done`}
                    className="border-muted-foreground" onCheckedChange={value => setDone({...done,[row.id]:value === true})}/>
                  Done
                </label>}
              </div>
              <p className="mt-3 leading-[1.55] text-muted-foreground">{row.detail}</p>
              {"adjust" in row && row.adjust !== row.detail && <p className="mt-2 leading-[1.55]">
                <strong className="mr-1.5 font-semibold text-primary">{row.status === "fail" ? "Fix" : "Verify"}</strong>{row.adjust}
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
