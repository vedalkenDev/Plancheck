import { FileUp, LockKeyhole, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function DrawingStart({ busy, choose, drop }: {
  busy: boolean;
  choose: () => void;
  drop: (file?: File) => void;
}) {
  const [drag, setDrag] = useState(false);

  return (
    <main
      className="plan-board grid flex-1 place-items-center px-5 py-12"
      onDragOver={event => { event.preventDefault(); setDrag(true); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag(false); }}
      onDrop={event => {
        event.preventDefault();
        setDrag(false);
        if (!busy) drop(event.dataTransfer.files[0]);
      }}
    >
      <section data-dragging={drag && !busy}
        className="relative w-full max-w-lg border bg-card px-6 py-10 text-center data-[dragging=true]:border-primary data-[dragging=true]:outline-2 data-[dragging=true]:outline-primary sm:p-14">
        {["-top-2 -left-2", "-top-2 -right-2", "-bottom-2 -left-2", "-right-2 -bottom-2"].map(position => (
          <Plus key={position} className={`absolute size-4 text-muted-foreground ${position}`} strokeWidth={1}/>
        ))}
        <h2 className="text-[2rem] leading-tight font-medium tracking-[-.045em]">New review</h2>
        <p className="mt-2 text-sm text-muted-foreground">Check a drawing set against SANS 10400.</p>
        <Button disabled={busy} onClick={choose} size="lg" className="mt-7 h-10 gap-2 px-5">
          <FileUp/>Open PDF
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          <span className="hidden sm:inline">{drag ? "Drop PDF to review" : "Or drag a PDF here"} · </span>40 MB max
        </p>
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <LockKeyhole size={13}/>Files stay on this device.
        </p>
      </section>
    </main>
  );
}
