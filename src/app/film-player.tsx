"use client";

import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { Maximize, Minimize, Pause, Play, Repeat, StepBack, StepForward, Volume2, VolumeX, X } from "lucide-react";
import { ContourField } from "./contour-field";
import styles from "./film-player.module.css";

const fps = 30;
const duration = 18;

function stamp(seconds: number) {
  const frame = Math.floor(seconds * fps + .001);
  return [0, Math.floor(frame / fps), frame % fps].map(n => String(n).padStart(2, "0")).join(":");
}

const FilmContext = createContext({ open: false, showFilm: () => {} });

export function FilmTrigger({ teaser = false }: { teaser?: boolean }) {
  const { showFilm, open } = useContext(FilmContext);
  if (teaser) return (
    <section className={styles.teaser} aria-label="Brand film">
      <ContourField suspended={open} />
      <button className={styles.screen} onClick={showFilm} aria-haspopup="dialog">
        <span>Architectural details</span>
        <span><Play size={16} fill="currentColor" /> Watch film <small>00:18</small></span>
      </button>
    </section>
  );
  return (
    <button className={styles.watch} aria-haspopup="dialog" onClick={showFilm}>
      <Play size={15} fill="currentColor" /> Watch film <span>18s</span>
    </button>
  );
}

export function FilmPlayer({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);

  function showFilm() {
    flushSync(() => setOpen(true));
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLButtonElement>(`.${styles.play}`)?.focus();
    video.current?.play().catch(() => {});
  }

  return (
    <FilmContext.Provider value={{ open, showFilm }}>
      {children}
      <dialog className={styles.dialog} ref={dialog} aria-label="Architectural details"
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}
        onClose={() => { video.current?.pause(); setOpen(false); }}>
        {open && <Player video={video} close={() => dialog.current?.close()} />}
      </dialog>
    </FilmContext.Provider>
  );
}

function seek(video: HTMLVideoElement, seconds: number) {
  video.currentTime = Math.max(0, Math.min(duration, seconds));
}

function Player({ video, close }: { video: React.RefObject<HTMLVideoElement | null>; close: () => void }) {
  const deck = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    function update() { setFull(document.fullscreenElement === deck.current); }
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  function toggle() {
    const v = video.current;
    if (v?.paused) v.play().catch(() => setPlaying(false));
    else v?.pause();
  }

  function step(n: number) {
    const v = video.current;
    if (!v) return;
    v.pause();
    seek(v, Math.min(duration - 1 / fps, (Math.round(v.currentTime * fps) + n) / fps));
  }

  function fullscreen() {
    if (full) { if (document.fullscreenElement) void document.exitFullscreen(); else setFull(false); }
    else if (document.fullscreenEnabled) void deck.current?.requestFullscreen().catch(() => setFull(true));
    else setFull(true);
  }

  function key(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLSelectElement) return;
    if (event.key === " " && event.target instanceof HTMLButtonElement) return;
    switch (event.key.toLowerCase()) {
      case " ": case "k": toggle(); break;
      case "arrowleft": case ",": step(-1); break;
      case "arrowright": case ".": step(1); break;
      case "f": fullscreen(); break;
      case "m": setMuted(!muted); break;
      case "l": setLoop(!loop); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div ref={deck} className={styles.deck} onKeyDown={key} data-full={full}>
      <div className={styles.head}>
        <span>Architectural details</span>
        <button aria-label="Close film" onClick={close}><X /></button>
      </div>
      {error ? <p role="alert">The film could not load. <a href="/brand/details.mp4">Open the video file</a></p> :
        <video ref={video} playsInline aria-label="PlanCheck architectural animation with music"
          src="/brand/details.mp4" poster="/brand/details.webp" loop={loop} muted={muted} onClick={toggle}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setError(true)} />}
      {!error && <div className={styles.controls}>
        <Timeline video={video} playing={playing} />
        <div className={styles.keys}>
          <button className={styles.play} aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <button className={styles.step} aria-label="Previous frame" onClick={() => step(-1)}><StepBack /></button>
          <button className={styles.step} aria-label="Next frame" onClick={() => step(1)}><StepForward /></button>
          <select aria-label="Playback speed" defaultValue="1" onChange={event => video.current!.playbackRate = Number(event.target.value)}>
            {[.25,.5,.75,1,1.25,1.5,2].map(speed => <option key={speed} value={speed}>{speed}×</option>)}
          </select>
          <button aria-label="Loop" aria-pressed={loop} onClick={() => setLoop(!loop)}><Repeat /></button>
          <button aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>
          <button aria-label={full ? "Exit fullscreen" : "Fullscreen"} onClick={fullscreen}>{full ? <Minimize /> : <Maximize />}</button>
        </div>
      </div>}
    </div>
  );
}

function Timeline({ video, playing }: { video: React.RefObject<HTMLVideoElement | null>; playing: boolean }) {
  const [time,setTime] = useState(0);
  const [peek,setPeek] = useState<number | null>(null);
  const resume = useRef(false);
  useEffect(() => {
    const v = video.current!;
    let frame: number;
    function update() { setTime(v.currentTime); }
    function tick() { update(); frame = requestAnimationFrame(tick); }
    if (playing) tick();
    v.addEventListener("seeked", update);
    v.addEventListener("timeupdate", update);
    return () => {
      cancelAnimationFrame(frame);
      v.removeEventListener("seeked", update);
      v.removeEventListener("timeupdate", update);
    };
  }, [playing, video]);

  function hover(event: PointerEvent<HTMLInputElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setPeek(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
  }
  const tile = Math.min(15,Math.floor((peek ?? 0)*16));
  return (
    <>
      <div className={styles.track}>
        <div className={styles.fill} style={{width: time / duration * 100 + "%"}} />
        {peek !== null && <div className={styles.peek} aria-hidden style={{
          left: `clamp(80px, ${peek*100}%, 100% - 80px)`,
          backgroundPosition: `${tile%4*100/3}% ${Math.floor(tile/4)*100/3}%`
        }}><span>{stamp(peek * duration)}</span></div>}
        <input aria-label="Seek" type="range" min={0} max={duration} step={.001} value={time}
          aria-valuetext={time.toFixed(2) + " seconds"}
          onPointerMove={hover} onPointerLeave={() => setPeek(null)}
          onPointerDown={event => {
            resume.current = !video.current!.paused;
            video.current!.pause();
            event.currentTarget.setPointerCapture(event.pointerId);
            hover(event);
          }}
          onLostPointerCapture={() => {
            setPeek(null);
            if (resume.current) void video.current?.play().catch(() => {});
          }}
          onChange={event => {
            const seconds = event.target.valueAsNumber;
            setTime(seconds);
            seek(video.current!, seconds);
          }} />
      </div>
      <span className={styles.time}>{stamp(time)} <span>/ {stamp(duration)}</span></span>
    </>
  );
}
