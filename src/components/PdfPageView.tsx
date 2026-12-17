"use client";

import { EvidenceContext } from "./FindingEvidence";
import { ChevronLeft, ChevronRight, Minus, Plus, Scaling, X } from "lucide-react";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { getDocumentProxy } from "unpdf";
import { Button } from "@/components/ui/button";

type PdfDoc = Awaited<ReturnType<typeof getDocumentProxy>>;

const MAX_PX = 8192;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 8;

export function PdfPageView({
  bytes,
  label,
  page,
  sheets,
  expand,
}: {
  bytes: ArrayBuffer;
  label: string;
  page: number;
  sheets?: ReactNode;
  expand?: ReactNode;
}) {
  const viewer = useContext(EvidenceContext);
  const selected = viewer?.selected?.page === page ? viewer.selected : null;
  const region = selected?.region;
  const sources = viewer?.group ?? [];
  const position = selected ? sources.indexOf(selected) : -1;
  const highlight = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<PdfDoc | null>(null);
  const bytesRef = useRef<ArrayBuffer | null>(null);
  const group = viewer?.group;
  const [manual, setManual] = useState<{
    target: typeof selected;
    group: typeof group;
    value: number;
    centerX: number;
    centerY: number;
  } | null>(null);
  const requested = manual?.target === selected && manual.group === group ? manual.value : null;
  const pan = useRef<{ x: number; y: number } | null>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [status, setStatus] = useState(`Drawing sheet ${page}…`);
  const [drawn, setDrawn] = useState<{ page: number; height: number; width: number; zoom: number; target: typeof selected; requested: number | null } | null>(null);
  const ready = drawn?.page === page && drawn.height === height && drawn.width === width && drawn.target === selected && drawn.requested === requested;
  const zoom = drawn?.zoom ?? 1;
  function setZoom(value: number) {
    const host = hostRef.current;
    if (!host) return;
    setManual({
      target: selected, group, value: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value)),
      centerX: (host.scrollLeft + host.clientWidth / 2) / host.scrollWidth,
      centerY: (host.scrollTop + host.clientHeight / 2) / host.scrollHeight,
    });
  }

  useEffect(() => {
    if (!ready) return;
    const host = hostRef.current;
    const target = highlight.current;
    if (!host) return;
    if (target) {
      const viewport = host.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      host.scrollBy(box.left + box.width / 2 - viewport.left - viewport.width / 2,
        box.top + box.height / 2 - viewport.top - viewport.height / 2);
    }
    if (selected) {
      host.parentElement?.scrollIntoView({ block: "nearest" });
    } else if (manual && requested !== null) {
      host.scrollTo(manual.centerX * host.scrollWidth - host.clientWidth / 2,
        manual.centerY * host.scrollHeight - host.clientHeight / 2);
    }
  }, [selected, group, ready, manual, requested]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const next = Math.floor(entries[0]?.contentRect.width ?? 0);
      if (next > 2) {
        setSize({width: next, height: Math.floor(entries[0].contentRect.height)});
      }
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width < 8) {
      return;
    }
    const surface = canvas;
    let cancelled = false;
    let task: { cancel(): void } | undefined;

    async function draw() {
      try {
        if (bytesRef.current !== bytes || !pdfRef.current) {
          await closePdf(pdfRef.current);
          const copy = new Uint8Array(bytes.byteLength);
          copy.set(new Uint8Array(bytes));
          const opened = await getDocumentProxy(copy, { maxImageSize: 16_777_216 });
          if (cancelled) {
            await closePdf(opened);
            return;
          }
          pdfRef.current = opened;
          bytesRef.current = bytes;
        }
        const pdf = pdfRef.current;
        const pdfPage = await pdf.getPage(page);
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const dpr = window.devicePixelRatio || 1;
        const fit = Math.min(width / base.width, height / base.height);
        // Aim for a readable line of text while keeping the entire highlighted quote in view.
        const zoom = requested ?? (region
          ? Math.max(1, Math.min(MAX_ZOOM, 23 / (region.height * base.height * fit), width / (region.width * base.width * fit)))
          : 1);
        const scale = Math.min(fit * zoom * dpr, MAX_PX / base.width, MAX_PX / base.height);
        const viewport = pdfPage.getViewport({ scale: Math.max(0.1, scale) });
        surface.width = Math.floor(viewport.width);
        surface.height = Math.floor(viewport.height);
        surface.style.width = `${Math.floor(base.width * fit * zoom)}px`;
        surface.style.height = `${Math.floor(base.height * fit * zoom)}px`;
        const ctx = surface.getContext("2d");
        if (!ctx) {
          throw new Error("canvas");
        }
        const render = pdfPage.render({
          canvas: surface,
          canvasContext: ctx,
          viewport,
        });
        task = render;
        await render.promise;
        if (!cancelled) {
          setDrawn({ page, width, height, zoom, target: selected, requested });
        }
      } catch {
        if (!cancelled) {
          setStatus("This sheet could not be drawn.");
        }
      }
    }

    void draw();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [bytes, page, selected, region, requested, width, height]);

  useEffect(
    () => () => {
      void closePdf(pdfRef.current);
      pdfRef.current = null;
    },
    [],
  );

  return (
    <div className="relative flex h-full w-full flex-col">
      <div ref={hostRef} className="plan-board flex min-h-0 flex-1 overflow-auto p-3 sm:p-6 data-[pannable=true]:cursor-grab data-[pannable=true]:active:cursor-grabbing"
        data-pannable={zoom > 1}
        onPointerDown={event => {
          if (zoom <= 1 || event.pointerType !== "mouse" || event.button !== 0) return;
          const host = event.currentTarget;
          host.setPointerCapture(event.pointerId);
          pan.current = { x: host.scrollLeft + event.clientX, y: host.scrollTop + event.clientY };
        }}
        onPointerMove={event => {
          if (pan.current) event.currentTarget.scrollTo(pan.current.x - event.clientX, pan.current.y - event.clientY);
        }}
        onLostPointerCapture={() => { pan.current = null; }}
>
        <div className={`relative m-auto w-fit shrink-0 shadow-xl ${ready ? "" : "invisible"}`}>
          <canvas ref={canvasRef} aria-label={label} className="block max-w-none bg-white" />
          {region && (
            <div
              ref={highlight}
              role="img"
              aria-label={`Highlighted on sheet ${page}: ${selected.quote}`}
              className="pointer-events-none absolute bg-amber-300/35 outline-2 outline-offset-2 outline-amber-600"
              style={{
                left: `${region.left * 100}%`,
                top: `${region.top * 100}%`,
                width: `${region.width * 100}%`,
                height: `${region.height * 100}%`,
              }}
            />
          )}
        </div>
      </div>
      {selected && (
        <div className="order-first flex shrink-0 items-center gap-1 border-b bg-card px-2 py-1">
          {position >= 0 && sources.length > 1 && (
            <>
              <Button size="icon-sm" variant="ghost" aria-label="Previous source" disabled={!position}
                onClick={() => viewer?.select(sources[position - 1], sources)}>
                <ChevronLeft />
              </Button>
              <span className="text-xs tabular-nums" aria-live="polite">{position + 1}/{sources.length}</span>
              <Button size="icon-sm" variant="ghost" aria-label="Next source" disabled={position === sources.length - 1}
                onClick={() => viewer?.select(sources[position + 1], sources)}>
                <ChevronRight />
              </Button>
            </>
          )}
          <span className="min-w-0 flex-1 truncate text-xs" title={selected.quote}>{selected.quote}</span>
          <Button variant="ghost" size="icon-sm" onClick={() => viewer?.select(null)} aria-label="Clear source selection">
            <X />
          </Button>
        </div>
      )}
      {ready ? null : (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-sm text-muted-foreground">
          {status}
        </p>
      )}
      <div className="pdf-tools flex shrink-0 flex-wrap items-center justify-center gap-2 border-t bg-card px-3 py-2">
        {sheets && <div className="flex min-w-0 flex-1 items-center max-lg:basis-full">
          {sheets}
          <div className="ml-auto lg:hidden">{expand}</div>
        </div>}
        <div className="flex items-center gap-1 rounded-md border bg-background p-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom out"
          disabled={zoom <= MIN_ZOOM}
          onClick={() => setZoom(zoom / 1.25)}
        >
          <Minus />
        </Button>
        <span className="min-w-11 text-center font-mono text-xs">{Math.round(zoom * 100)}%</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom in"
          disabled={zoom >= MAX_ZOOM}
          onClick={() => setZoom(zoom * 1.25)}
        >
          <Plus />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Fit page" title="Fit page"
          onClick={() => setZoom(1)}
        >
          <Scaling /> Fit
        </Button>
        </div>
        {expand && <div className="hidden lg:block">{expand}</div>}
      </div>
    </div>
  );
}

async function closePdf(pdf: PdfDoc | null) {
  if (!pdf) {
    return;
  }
  await pdf.cleanup();
  await pdf.loadingTask.destroy();
}
