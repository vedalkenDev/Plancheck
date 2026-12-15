import { ArrowUpRight, ChevronDown, FileUp, LockKeyhole, Plus } from "lucide-react";
import { useState } from "react";
import type { SampleDrawing } from "@/data/types";

const examples = [
  { id: "747-villa", name: "747 Villa", detail: "Floor plan", sheets: 1, credit: "MichaelScott99" },
  { id: "dogtrot", name: "Dogtrot house", detail: "Floor plan", sheets: 1, credit: "Altairisfar / Matthew Woehlke" },
  { id: "courtyard-set", name: "Courtyard house", detail: "Stairs and glazing", sheets: 2 },
  { id: "revision-set", name: "Office building", detail: "Conflicting dimensions", sheets: 2 },
  { id: "marine-drive-set", name: "69 Marine Drive", detail: "Drawing notes", sheets: 2 },
];

export function DrawingStart({ samples, busy, choose, drop, load }: {
  samples: SampleDrawing[];
  busy: boolean;
  choose: () => void;
  drop: (file?: File) => void;
  load: (sample: SampleDrawing) => void;
}) {
  const [drag, setDrag] = useState(false);
  const [active, setActive] = useState(0);
  const featured = examples.flatMap(example => {
    const sample = samples.find(item => item.id === example.id);
    return sample ? [{...example, sample}] : [];
  });
  const preview = featured[active];
  const others = samples.filter(sample => !examples.some(example => example.id === sample.id));

  return (
    <main
      className="relative grid flex-1 md:grid-cols-[clamp(22rem,35%,32rem)_1fr]"
      onDragOver={event => { event.preventDefault(); setDrag(true); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag(false); }}
      onDrop={event => {
        event.preventDefault();
        setDrag(false);
        if (!busy) drop(event.dataTransfer.files[0]);
      }}
    >
      <div className="flex flex-col border-r bg-card px-6 pt-9 pb-6 lg:px-11 lg:pt-[clamp(3rem,9vh,7rem)]">
        <h2 className="text-[1.9rem] leading-tight font-medium tracking-[-.045em] lg:text-[2.125rem]">New review</h2>
        <p className="mt-2 mb-6 text-sm leading-relaxed text-muted-foreground">Check a drawing set against SANS 10400.</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button disabled={busy} onClick={choose} className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:brightness-95">
            <FileUp size={16}/>Open PDF
          </button>
          <span className="text-[13px] text-muted-foreground"><span className="hidden lg:inline">or drop here · </span>40 MB max</span>
        </div>
        <section className="mt-10 lg:mt-14">
          <h3 className="mb-2 flex items-center justify-between border-b pb-3 text-[13px] font-semibold">
            Sample drawings
            <span className="font-mono text-[11px] font-normal text-muted-foreground">{samples.length}</span>
          </h3>
          {featured.map(({id, name, sample, detail}, index) => (
            <button key={id} disabled={busy} onClick={() => load(sample)}
              onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)}
              data-current={index === active}
              className="sample-row group -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-md px-3 py-3 text-left hover:bg-muted md:data-[current=true]:bg-muted">
              <span className="hidden font-mono text-[11px] text-muted-foreground md:block md:group-data-[current=true]:text-primary">0{index + 1}</span>
              <span aria-hidden="true" className="h-10 w-16 shrink-0 bg-contain bg-center bg-no-repeat md:hidden dark:invert"
                style={{ backgroundImage: `url("${sample.href.replace(/\.pdf$/, ".webp")}")` }}/>
              <span className="flex-1 text-[15px] font-medium tracking-[-.015em]">{name}
                <span className="mt-0.5 block text-xs font-normal tracking-normal text-muted-foreground">{detail}</span>
              </span>
              <ArrowUpRight size={16} className="text-muted-foreground md:group-data-[current=true]:text-foreground"/>
            </button>
          ))}
          {others.length > 0 && <details className="group mt-2 border-t text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[13px] text-muted-foreground hover:text-foreground">
              More samples <ChevronDown size={15} className="group-open:rotate-180"/>
            </summary>
            <div className="grid gap-1">
              {others.map(sample => <button key={sample.id} disabled={busy} onClick={() => load(sample)}
                className="rounded-md p-2 text-left hover:bg-muted">{sample.label}</button>)}
            </div>
          </details>}
        </section>
        <p className="mt-auto flex items-center gap-2 pt-6 text-xs text-muted-foreground">
          <LockKeyhole size={13}/>Files stay on this device.
          <a href="/samples/SOURCES.md" className="ml-auto hover:underline md:hidden">Credits</a>
        </p>
      </div>
      {preview && <figure className="plan-board sticky top-0 hidden h-[calc(100dvh-3.75rem)] min-h-96 flex-col p-[clamp(2rem,5vw,6rem)] md:flex">
        <button aria-label={`Open sample ${preview.name}`} disabled={busy} onClick={() => load(preview.sample)}
          className="relative min-h-0 flex-1 text-muted-foreground">
          {["-top-2 -left-2", "-top-2 -right-2", "-bottom-2 -left-2", "-right-2 -bottom-2"].map(position => (
            <Plus key={position} className={`absolute size-4 ${position}`} strokeWidth={1}/>
          ))}
          {featured.map(({sample}, index) => (
            <span key={sample.id} className="absolute inset-[6%] bg-contain bg-center bg-no-repeat opacity-90 dark:invert"
              style={{ backgroundImage: `url("${sample.href.replace(/\.pdf$/, ".webp")}")`, visibility: active === index ? "visible" : "hidden" }}/>
          ))}
        </button>
        <figcaption className="mt-8 flex items-baseline gap-4">
          <span className="font-mono text-xs text-primary">0{active + 1}</span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-medium tracking-tight">{preview.name}</h3>
            <p className="mt-1 min-h-8 text-xs text-muted-foreground">{preview.detail}
              {preview.credit && <> · {preview.credit} · <a className="hover:underline" href="/samples/SOURCES.md">CC BY-SA 3.0</a></>}
            </p>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">01 / 0{preview.sheets}</span>
        </figcaption>
      </figure>}
      {drag && <div className="pointer-events-none fixed inset-4 z-10 grid place-items-center rounded-xl border-2 border-primary bg-card/95 text-xl font-medium">
        Drop PDF to review
      </div>}
    </main>
  );
}
