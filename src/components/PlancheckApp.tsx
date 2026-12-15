"use client";

import { ChevronLeft, ChevronRight, History, BookOpen, Maximize2, ArrowLeft, Save, GitCompare, Download, ChevronDown, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { EvidenceContext } from "./FindingEvidence";
import { DrawingStart } from "./DrawingStart";
import { Findings } from "./Findings";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "./ui/dropdown-menu";
import { PdfPageView } from "@/components/PdfPageView";
import { ReviewDock } from "@/components/ReviewDock";
import { SansBook } from "@/components/SansBook";
import { ScanLoader } from "@/components/scanner/figure";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { CheckEvidence, AuditSample, SampleDrawing } from "@/data/types";
import { auditFromDrawing } from "@/lib/pdf/audit-from-drawing";
import type { DrawingExtract } from "@/lib/pdf/types";
import { auditToReport, downloadBlob } from "@/lib/checklist";
import { extractPdf, type ExtractProgress } from "@/lib/pdf/extract";

import { compare, restoreProgress, type Snapshot, type Comparison } from "@/lib/revisions";
import { deleteDrawing, listHistory, readDrawing, saveDrawing, updateProgress, type Entry, type Drawing, type HistoryItem } from "@/lib/history";
import { auditPdf } from "@/lib/pdf/report";
import { stampPdf } from "@/lib/pdf/stamp";

type PlancheckAppProps = {
  samples: SampleDrawing[];
  userEmail: string;
};

const DRAWING_NAME = /\.pdf$/i;
const MAX_BYTES = 40 * 1024 * 1024;


type LoadedPdf = Drawing & Snapshot & {
  entry?: Entry;
  previous?: Snapshot & { id?: string };
};

function etaText(progress: ExtractProgress | null) {
  const startedAt = progress?.startedAt ?? 0;
  if (!progress || progress.page < 1 || progress.total < 2 || startedAt <= 0) {
    return null;
  }
  const elapsed = Date.now() - startedAt;
  const remainingMs = (elapsed / progress.page) * (progress.total - progress.page);
  const seconds = Math.max(1, Math.round(remainingMs / 1000));
  if (seconds < 60) {
    return `About ${seconds}s left`;
  }
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `About ${minutes} min left`;
}

export function PlancheckApp({ samples, userEmail }: PlancheckAppProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [viewed, setViewed] = useState<LoadedPdf | null>(null);
  const [selection, setSelection] = useState<{ selected: CheckEvidence; group: CheckEvidence[] } | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<ExtractProgress | null>(null);
  const [done, setTicks] = useState<Record<string, boolean>>({});
  const runId = useRef(0);

  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [saving, setSaving] = useState(false);
  const revisionRef = useRef<HTMLInputElement>(null);
  const writes = useRef(Promise.resolve());
  const comparison = useMemo(() => viewed?.previous ? compare(viewed.previous, viewed) : undefined, [viewed]);

  function setDone(ticks: Record<string, boolean>) {
    setTicks(ticks);
    if (!viewed?.entry) return;
    const entry = { ...viewed.entry, audit: viewed.audit, done: ticks };
    const id = runId.current;
    writes.current = writes.current.then(async () => {
      if (!await updateProgress(userEmail, entry)) throw new Error();
    }).catch(() => {
      if (id === runId.current) {
        setViewed(current => current && { ...current, entry: undefined });
        setError("Progress could not be saved. Save a new copy to keep these changes.");
      }
    });
  }

  async function manage(action: () => Promise<void>) {
    setError(null);
    setSaving(true);
    try {
      await writes.current;
      await action();
    } catch {
      setError("Device storage unavailable. Check browser permissions and free space.");
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    if (!viewed) return;
    const { audit, sheets, previous, pdfBytes, extract } = viewed;
    const entry = { id: crypto.randomUUID(), previousId: previous?.id, audit, sheets, saved: Date.now(), done };
    await saveDrawing(userEmail, entry, { pdfBytes, extract });
    setViewed({ ...viewed, entry });
    setHistory(null);
  }

  async function reopen(item: HistoryItem) {
    const { drawing, entry, previous } = await readDrawing(userEmail, item);
    if (!drawing || !entry) throw new Error();
    const audit = auditFromDrawing(entry.audit.label, drawing.extract);
    reset();
    setViewed({ ...drawing, audit, sheets: entry.sheets, previous, entry });
    setTicks(restoreProgress(entry.audit, audit, entry.done));
  }

  async function remove(entry: HistoryItem) {
    if (!window.confirm(`Delete ${entry.label} and its review progress from this device?`)) return;
    await deleteDrawing(userEmail, entry.id);
    if (viewed?.entry?.id === entry.id) reset();
    else if (viewed?.previous?.id === entry.id) setViewed({ ...viewed, previous: undefined });
    setHistory(history?.filter(item => item.id !== entry.id) ?? []);
  }

  function resetChecks() {
    setSelection(null);
    setTicks({});
    setHistory(null);
  }

  function select(item: CheckEvidence | null, group: CheckEvidence[] = []) {
    setSelection(item ? { selected: item, group } : null);
    if (item?.page) setSheetIndex(item.page - 1);
  }

  function changeSheet(index: number) {
    setSelection(null);
    setSheetIndex(index);
  }

  function reset() {
    runId.current += 1;
    setViewed(null);
    setSheetIndex(0);
    setError(null);
    setReading(false);
    setProgress(null);
    resetChecks();
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  async function onFile(file: File | undefined, revision = false) {
    if (!file) return;
    if (!DRAWING_NAME.test(file.name)) {
      setError("Please choose a PDF.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That drawing is too large to read here. Try a smaller file.");
      return;
    }
    await openPdf(file.name, () => file.arrayBuffer(), revision);
  }

  async function loadSample(sample: SampleDrawing) {
    await openPdf(sample.label, async () => {
      const response = await fetch(sample.href);
      if (!response.ok) throw new Error("The sample drawing could not be loaded.");
      return response.arrayBuffer();
    });
  }

  async function openPdf(label: string, load: () => Promise<ArrayBuffer>, revision = false) {
    const id = ++runId.current;
    setError(null);
    setReading(true);
    setProgress({ page: 0, total: 0 });
    try {
      const pdfBytes = await load();
      if (runId.current !== id) return;
      const extract = await extractPdf(label, pdfBytes, {
        onProgress(info) {
          if (runId.current === id) setProgress(info);
        },
      });
      if (runId.current !== id) return;
      const audit = auditFromDrawing(label, extract);
      const previous = revision && viewed
        ? { audit: viewed.audit, sheets: viewed.sheets, id: viewed.entry?.id }
        : undefined;
      setSheetIndex(0);
      resetChecks();
      setViewed({ pdfBytes, extract, audit, sheets: extract.sheets.length, previous });
    } catch {
      if (runId.current !== id) return;
      setError("The PDF could not be opened. Try another PDF or export a fresh copy.");
    } finally {
      if (runId.current === id) {
        setReading(false);
        setProgress(null);
      }
    }
  }

  const [panel, setPanel] = useState<"SANS 10400" | "Project history" | "Account" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = reading || saving;

  function openPanel(name: NonNullable<typeof panel>) {
    setPanel(name);
    dialog.current?.showModal();
  }

  function canLeave() {
    return !viewed || viewed.entry || !Object.values(done).some(Boolean) ||
      window.confirm("Leave this drawing without saving your review ticks?");
  }

  return (
    <div className="workspace flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex h-15 shrink-0 items-center gap-1 border-b bg-card px-3 sm:gap-2 sm:px-6 lg:px-10">
        <h1 className="mr-auto flex items-center gap-2 text-[19px] font-semibold tracking-[-.045em]">
          <svg viewBox="0 0 28 28" className="size-6 text-primary" fill="currentColor" aria-hidden="true">
            <path d="M1 1h26v14h-4V5H5v18h8v4H1Z"/>
            <path d="M8 8h12v4H8Zm1 9 3-3 5 5 8-9 3 3-11 12Z"/>
          </svg>
          Plancheck
        </h1>
        <Button variant="ghost" className="text-muted-foreground" aria-label="Project history" title="Project history" disabled={reading} aria-disabled={busy}
          onClick={() => {
            if (busy) return;
            openPanel("Project history");
            setHistory(null);
            void manage(async () => setHistory(await listHistory(userEmail)));
          }}>
          <History/><span className="hidden sm:inline">Project history</span>
        </Button>
        <Button variant="ghost" className="text-muted-foreground" aria-label="SANS 10400" title="SANS 10400" onClick={() => openPanel("SANS 10400")}>
          <BookOpen/><span className="hidden sm:inline">SANS 10400</span>
        </Button>
        <ThemeToggle className="border-none bg-transparent dark:bg-transparent"/>
        <Button variant="secondary" size="icon" aria-label="Account" title={userEmail} onClick={() => openPanel("Account")} className="rounded-full uppercase">{userEmail[0]}</Button>
      </header>
      <dialog ref={dialog} className="m-auto max-h-[80dvh] w-[min(34rem,94vw)] rounded-xl border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/55" aria-label={panel ?? undefined}>
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{panel}</h2>
          <Button size="icon" variant="ghost" onClick={() => dialog.current?.close()} aria-label="Close"><X/></Button>
        </header>
        {panel === "Account" && <>
          <p className="mb-5 wrap-anywhere">{userEmail}</p>
          <form action="/auth/logout" method="post" className="flex items-center justify-between">
            <Button type="submit" variant="outline">Sign out</Button>
            <a href="https://vedalken.dev" className="text-sm text-muted-foreground hover:underline">Vedalken Dev</a>
          </form>
        </>}
        {panel === "SANS 10400" && <SansBook/>}
        {panel === "Project history" && <>
          <p className="mb-4 text-xs text-muted-foreground">Saved PDFs and progress remain in this browser after sign-out.</p>
          {!history ? <p role="status">{saving ? "Loading projects…" : ""}</p> : history.length ? <ul className="divide-y">
            {history.map(item => (
              <li key={item.id} className="flex flex-wrap items-center gap-2 py-3">
                <div className="min-w-40 flex-1 text-sm">
                  <p className="font-medium wrap-anywhere">{item.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(item.saved).toLocaleString()} · {item.sheets} {item.sheets === 1 ? "sheet" : "sheets"} · {item.failures} failed
                    {history.find(parent => parent.id === item.previousId) && " · Revision"}
                  </p>
                </div>
                <Button variant="outline" disabled={busy} onClick={() => {
                  if (canLeave()) void manage(async () => { await reopen(item); dialog.current?.close(); });
                }}>Reopen</Button>
                <Button variant="ghost" disabled={busy} onClick={() => void manage(() => remove(item))}>Delete</Button>
              </li>
            ))}
          </ul> : <p>No projects saved on this device.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </>}
      </dialog>
      <input ref={inputRef} hidden type="file" accept=".pdf,application/pdf" disabled={busy}
        onChange={event => { void onFile(event.target.files?.[0]); event.target.value = ""; }}/>
      <input ref={revisionRef} hidden type="file" accept=".pdf,application/pdf" disabled={busy} aria-label="Revised PDF"
        onChange={event => { if (event.target.files?.length && canLeave()) void onFile(event.target.files[0], true); event.target.value = ""; }}/>
      {error && <p className="bg-destructive/10 px-5 py-3 text-center text-sm text-destructive" role="alert">{error}</p>}
      {reading ? <main className="flex w-full flex-1 flex-col items-center justify-center gap-5 px-4 py-6" aria-busy="true">
        <div className="w-full max-w-xl"><ScanLoader/></div>
        <ReadProgress progress={progress}/>
        <Button variant="outline" onClick={() => { runId.current++; setReading(false); }}>Cancel</Button>
      </main> : !viewed ? (
        <DrawingStart samples={samples} busy={busy} load={loadSample} drop={onFile} choose={() => inputRef.current?.click()}/>
      ) : (
        <EvidenceContext.Provider value={{ selected: selection?.selected ?? null, group: selection?.group, select }}>
          <main className="flex flex-1 flex-col md:h-[calc(100dvh-3.75rem)] md:flex-none">
            <div className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2.5 sm:px-5">
              <Button variant="ghost" size="icon" disabled={busy} title="New drawing" aria-label="New drawing" onClick={() => { if (canLeave()) reset(); }}><ArrowLeft/></Button>
              <h2 className="min-w-0 flex-1 truncate text-sm font-medium" title={viewed.audit.label}>{viewed.audit.label}</h2>
              <div className="flex w-full items-center gap-2 max-sm:justify-between sm:w-auto">
                <Button aria-label={viewed.entry ? "Saved on this device" : "Save on this device"} variant="ghost" disabled={busy || !!viewed.entry} className="w-[4.7rem]" onClick={() => void manage(save)}><Save/>{viewed.entry ? "Saved" : "Save"}</Button>
                <Button aria-label="Compare revised PDF" variant="ghost" disabled={busy} onClick={() => revisionRef.current?.click()}><GitCompare/>Compare<span className="hidden lg:inline">revision</span></Button>
                <Exports audit={viewed.audit} extract={viewed.extract} pdfBytes={viewed.pdfBytes} done={done} comparison={comparison}/>
              </div>
            </div>
            <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_clamp(22rem,34vw,30rem)]">
              <section aria-label="Drawing" className="flex h-[42dvh] min-h-64 min-w-0 flex-col md:h-auto md:min-h-0">
                <DrawingPane pdfBytes={viewed.pdfBytes} label={viewed.audit.label} audit={viewed.audit}
                  sheets={viewed.extract.sheets} sheetIndex={sheetIndex} onSheet={changeSheet}
                  done={done} setDone={setDone} busy={busy}/>
              </section>
              <fieldset disabled={saving} className="min-h-0 min-w-0 border-l bg-card md:overflow-y-auto">
                <Findings audit={viewed.audit} done={done} setDone={setDone} comparison={comparison}/>
              </fieldset>
            </div>
            <p className="border-t px-4 py-2 text-xs text-muted-foreground max-md:order-first max-md:min-h-12" role="status">
              {saving ? "Accessing device storage…" : viewed.entry
                ? "Saved on this device. Review ticks save automatically."
                : "Unsaved · Saving keeps the PDF and review in this browser after sign-out. Use a trusted device."}
              {viewed.previous && !viewed.previous.id && " The previous PDF is unsaved. This comparison is temporary."}
            </p>
          </main>
        </EvidenceContext.Provider>
      )}
    </div>
  );
}

function DrawingPane({
  pdfBytes,
  label,
  audit,
  sheets,
  sheetIndex,
  onSheet,
  done,
  setDone,
  busy,
}: {
  pdfBytes: ArrayBuffer;
  label: string;
  audit: AuditSample;
  sheets: { name: string }[];
  sheetIndex: number;
  onSheet: (index: number) => void;
  done: Record<string, boolean>;
  setDone: (value: Record<string, boolean>) => void;
  busy: boolean;
}) {
  const [fullscreen, setFullscreen] = useState(false);

  return (
    <>
      <PdfPageView bytes={pdfBytes} label={label} page={sheetIndex + 1}
        sheets={<SheetSwitcher sheets={sheets} sheetIndex={sheetIndex} onSheet={onSheet}/>}
        expand={<Button variant="ghost" size="icon" disabled={busy} aria-label="Fullscreen" title="Fullscreen" onClick={() => setFullscreen(true)}>
          <Maximize2/>
        </Button>}/>
      {fullscreen ? (
        <FullscreenDrawing
          pdfBytes={pdfBytes}
          label={label}
          audit={audit}
          sheets={sheets}
          sheetIndex={sheetIndex}
          onSheet={onSheet}
          done={done}
          setDone={setDone}
          onClose={() => setFullscreen(false)}
        />
      ) : null}
    </>
  );
}

function SheetSwitcher({
  sheets,
  sheetIndex,
  onSheet,
}: {
  sheets: { name: string }[];
  sheetIndex: number;
  onSheet: (index: number) => void;
}) {
  if (sheets.length < 2) {
    return <span className="px-2 font-mono text-xs text-muted-foreground">Sheet 1 of 1</span>;
  }
  const last = sheets.length - 1;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Previous sheet"
        disabled={sheetIndex <= 0}
        onClick={() => onSheet(sheetIndex - 1)}
      >
        <ChevronLeft />
      </Button>
      <p className="shrink-0 text-xs tabular-nums">
        Sheet {sheetIndex + 1} of {sheets.length}
      </p>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Next sheet"
        disabled={sheetIndex >= last}
        onClick={() => onSheet(sheetIndex + 1)}
      >
        <ChevronRight />
      </Button>
      <select
        aria-label="Sheets"
        className="h-8 min-w-0 max-w-xs flex-1 rounded border border-border bg-card px-2 text-[13px]"
        value={sheetIndex}
        onChange={(event) => onSheet(Number(event.target.value))}
      >
        {sheets.map((sheet, index) => (
          <option key={`${sheet.name}-${index}`} value={index}>
            {sheet.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function FullscreenDrawing({
  pdfBytes,
  label,
  audit,
  sheets,
  sheetIndex,
  onSheet,
  done,
  setDone,
  onClose,
}: {
  pdfBytes: ArrayBuffer;
  label: string;
  audit: AuditSample;
  sheets: { name: string }[];
  sheetIndex: number;
  onSheet: (index: number) => void;
  done: Record<string, boolean>;
  setDone: (value: Record<string, boolean>) => void;
  onClose: () => void;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const sheetNavRef = useRef({ sheetIndex, sheets: sheets.length, onSheet });

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    sheetNavRef.current = { sheetIndex, sheets: sheets.length, onSheet };
  });

  useEffect(() => {
    const shell = shellRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let entered = false;
    shell?.requestFullscreen?.().then(
      () => {
        entered = true;
      },
      () => undefined,
    );

    function onFullscreenChange() {
      if (entered && !document.fullscreenElement) {
        onCloseRef.current();
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.fullscreenElement) {
        onCloseRef.current();
      }
      if (event.target instanceof HTMLSelectElement) return;
      const nav = sheetNavRef.current;
      if (event.key === "ArrowLeft") {
        onSheetNav(Math.max(0, nav.sheetIndex - 1));
      }
      if (event.key === "ArrowRight") {
        onSheetNav(Math.min(nav.sheets - 1, nav.sheetIndex + 1));
      }
    }

    function onSheetNav(index: number) {
      sheetNavRef.current.onSheet(index);
    }

    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKey);
      if (document.fullscreenElement === shell) {
        void document.exitFullscreen?.();
      }
    };
  }, []);

  return (
    <div ref={shellRef} className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex shrink-0 items-center gap-3 border-b px-3 py-2">
        <p className="hidden max-w-xs truncate lg:block text-sm font-medium">{label}</p>
        <SheetSwitcher sheets={sheets} sheetIndex={sheetIndex} onSheet={onSheet} />
        <div className="min-w-0 flex-1" />
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          <X />
          Exit
        </Button>
      </div>
      <div className="relative min-h-0 flex-1">
        <PdfPageView bytes={pdfBytes} label={label} page={sheetIndex + 1} />
        <ReviewDock audit={audit} done={done} setDone={setDone} />
      </div>
    </div>
  );
}

function ReadProgress({
  progress,
}: {
  progress: ExtractProgress | null;
}) {
  const total = progress?.total ?? 0;
  const page = progress?.page ?? 0;
  const headline =
    total < 1
      ? "Opening the PDF…"
      : page < 1
        ? `Found ${total} sheets. Reading text…`
        : progress?.ocr
          ? `Reading sheet ${page} of ${total} with OCR…`
          : `Reading sheet ${page} of ${total}`;
  const eta = etaText(progress);
  const percent = total > 0 ? Math.round((Math.max(page, 0) / total) * 100) : 0;
  return (
    <div className="flex min-h-20 w-full max-w-sm flex-col items-center gap-2 text-center">
      <p className="text-sm">{headline}</p>
      {eta ? <p className="text-xs text-muted-foreground">{eta}</p> : null}
      {total > 0 ? (
        <div
          className="h-1 w-48 overflow-hidden rounded bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={headline}
        >
          <div className="h-full bg-foreground" style={{ width: `${percent}%` }} />
        </div>
      ) : null}
    </div>
  );
}

function Exports({
  comparison,
  audit,
  extract,
  pdfBytes,
  done,
}: {
  comparison?: Comparison;
  audit: AuditSample;
  extract: DrawingExtract;
  pdfBytes: ArrayBuffer;
  done: Record<string, boolean>;
}) {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  function downloadChecklist() {
    downloadBlob(
      `${audit.fileStem}-checklist.txt`,
      auditToReport(audit),
      "text/plain;charset=utf-8",
    );
  }

  async function downloadDrawing(report = false) {
    setExporting(true);
    setExportError(false);
    try {
      if (report) {
        downloadBlob(`${audit.fileStem}-audit.pdf`, await auditPdf(audit, done, comparison), "application/pdf");
        return;
      }
      const annotated = await stampPdf(pdfBytes, audit, extract);
      downloadBlob(`${audit.fileStem}-annotated.pdf`, annotated, "application/pdf");
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button disabled={exporting}><Download/>{exporting ? "Preparing…" : "Export"}<ChevronDown/></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => void downloadDrawing(true)}>Download audit PDF</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void downloadDrawing()}>Download annotated PDF</DropdownMenuItem>
          <DropdownMenuItem onSelect={downloadChecklist}>Download checklist</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {exportError && <p role="alert" className="text-sm text-destructive">PDF export failed. Retry or export the checklist.</p>}
    </>
  );
}
