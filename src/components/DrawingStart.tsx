import { FileUp, Layers2, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Pavilion } from "./Pavilion";

export function DrawingStart({ busy, choose, drop }: {
  busy: boolean;
  choose: () => void;
  drop: (file?: File) => void;
}) {
  const [drag, setDrag] = useState(false);
  const [exploded, setExploded] = useState(true);
  const dragging = drag && !busy;

  return (
    <main
      className="drawing-start"
      data-dragging={dragging}
      onDragOver={event => { event.preventDefault(); setDrag(true); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag(false); }}
      onDrop={event => {
        event.preventDefault();
        setDrag(false);
        if (!busy) drop(event.dataTransfer.files[0]);
      }}
    >
      <div className="drawing-desk">
        <section className="drawing-prompt">
          <p className="technical-label flex items-center gap-2 text-xs text-primary">
            <span className="size-2 rounded-full bg-current"/> SANS 10400
          </p>
          <h2>{dragging ? "Drop PDF" : "New review"}</h2>
          <p className="drawing-summary">Check your plans against selected SANS requirements before council submission.</p>
          <div className="drawing-actions">
            <Button disabled={busy} onClick={choose} size="lg">
              <FileUp/>Open PDF
            </Button>
            <p className="text-[13px] text-muted-foreground">
              <span className="hidden sm:inline">{dragging ? "Release to review" : "or drop it here"} · </span>40 MB max
            </p>
          </div>
        </section>
        <figure className="drawing-model" data-exploded={exploded && !dragging}>
          <Pavilion />
          <figcaption>
            <span>01 &nbsp;/&nbsp; Pavilion</span>
            <button type="button" aria-pressed={exploded} onClick={() => setExploded(!exploded)}>
              <Layers2 size={15}/>Exploded view
            </button>
          </figcaption>
        </figure>
      </div>
      <footer className="drawing-foot">
        <p className="flex items-center gap-2"><LockKeyhole size={14}/>Files stay on this device.</p>
        <span className="hidden sm:block">Pre-submission review</span>
      </footer>
    </main>
  );
}
