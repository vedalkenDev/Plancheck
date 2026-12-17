import { summary, type Comparison } from "@/lib/revisions";
import { FindingEvidence } from "./FindingEvidence";

export function RevisionPanel({ comparison }: { comparison: Comparison }) {
  return (
    <details className="border-t pt-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Compared with {comparison.previous}
        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
          {summary(comparison).map(count => (
            <span className="font-mono text-xs text-muted-foreground tabular-nums" key={count}>{count}</span>
          ))}
        </span>
      </summary>
      <p className="mt-3 text-xs text-muted-foreground">
        Confirm the drawings cover the same scope. Only a passing check can resolve a finding.
        Missing or incomplete results need verification. Review ticks start fresh on each revision.
      </p>
      <ul className="mt-2 divide-y">
        {comparison.changes.map(({ kind, before, after }) => (
          <li className="space-y-1 py-3" key={after?.id ?? before?.id}>
            <p className="font-medium">{kind} · {after?.check ?? before?.check}</p>
            {before && <p className="text-muted-foreground">Before · {before.status} · {before.detail}</p>}
            <p>Now · {after ? `${after.status} · ${after.detail}` : "No result"}</p>
            {after && <FindingEvidence row={after} />}
          </li>
        ))}
      </ul>
    </details>
  );
}
