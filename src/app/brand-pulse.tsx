"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStillness } from "@/components/iso/live";
import styles from "./landing.module.css";

export function DotAccent() {
  return (
    <svg width="49" height="15" viewBox="0 0 50 15" aria-hidden className={styles.accent}>
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i} opacity={1 - i * .09} style={{ animationDelay: `${i * 115}ms` }}>
          {[2.5, 7.5, 12.5].map(y => <circle key={y} cx={2.5 + i * 5} cy={y} r={2.25 - i * .11} />)}
        </g>
      ))}
    </svg>
  );
}

const tau = Math.PI * 2;
const tones = Array.from({ length: 64 }, (_, i) => {
  const t = Math.min(1, Math.max(0, (i / 63 - .32) * 3));
  return `rgb(${245 + 10 * t} ${244 - 108 * t} ${239 - 156 * t})`;
});

type PointerField = { x: number; y: number; strength: number };

function draw(ctx: CanvasRenderingContext2D, width: number, height: number, phase: number, pointer: PointerField) {
  ctx.clearRect(0, 0, width, height);
  // Each dot pitch on the 696-unit lockup spans two columns here.
  const pitch = Math.max(5, Math.min(width * (width <= 1050 ? .9 : .87), 1320) * 5 / 696);
  // The canvas includes space above and below the wave for the outer ripples.
  const amplitude = height / 1.5;
  const radius = amplitude * .95;
  const reach = radius ** 2;
  const rows = Math.ceil(height / pitch);
  const start = width / 2 - Math.ceil(width / (2 * pitch)) * pitch;
  for (let x = start; x < width + pitch; x += pitch) {
    const u = x / width;
    const ridge = .48 - .23 * Math.cos(u * tau * 1.3 + .33 * Math.sin(phase))
      + .08 * Math.sin(u * tau * 2 + phase);
    for (let row = 0; row < rows; row++) {
      const y = (row + .5) * pitch;
      const v = .5 + (y - height / 2) / amplitude;
      const distance = v - ridge;
      const contour = .5 + .5 * Math.cos(29 * distance - phase + 3 * u);
      const power = Math.exp(-10 * distance ** 2) * (.16 + .84 * contour ** 3);
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const d2 = dx * dx + dy * dy;
      // A soft lens expands the dot field locally without moving its outer edge.
      const influence = pointer.strength && d2 < reach
        ? pointer.strength * (1 - d2 / reach) ** 3 : 0;
      const fade = Math.min(1, Math.max(0, Math.min(y, height - y) / (.26 * height)));
      const glow = (power + (1 - power) * influence) * fade ** 2 * (3 - 2 * fade);
      if (glow < .017) continue;
      ctx.beginPath();
      ctx.fillStyle = tones[Math.round(glow * 63)];
      ctx.globalAlpha = glow;
      ctx.arc(x + dx * influence * .31, y + dy * influence * .31,
        pitch * (.115 + .335 * glow + .1 * influence), 0, tau);
      ctx.fill();
    }
  }
}

export function FooterPulse() {
  const field = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const [paused, setPaused] = useState(false);
  const still = useStillness();

  useEffect(() => {
    const container = field.current!;
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const pointer = { x: 0, y: 0, strength: 0 };
    const target = { x: 0, y: 0, strength: 0 };
    const fine = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !fine.matches) return;
      target.x = event.offsetX;
      target.y = event.offsetY;
      target.strength = 1;
      if (!pointer.strength) {
        pointer.x = target.x;
        pointer.y = target.y;
      }
    }
    function leave() { target.strength = 0; }
    let width = 0, height = 0, frame = 0, last = 0;
    const resize = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      const scale = Math.min(window.devicePixelRatio, 2);
      el.width = Math.round(width * scale);
      el.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(ctx, width, height, elapsed.current * tau / 6000, pointer);
    });
    resize.observe(el);
    const tick = (now: number) => {
      const dt = Math.min(now - last, 66);
      if (dt >= 32 || target.strength || pointer.strength) {
        const follow = 1 - Math.exp(-dt / 55);
        pointer.x += (target.x - pointer.x) * follow;
        pointer.y += (target.y - pointer.y) * follow;
        pointer.strength += (target.strength - pointer.strength) * (1 - Math.exp(-dt / (target.strength ? 60 : 110)));
        if (pointer.strength < .005) pointer.strength = 0;
        elapsed.current += dt;
        draw(ctx, width, height, elapsed.current * tau / 6000, pointer);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      const running = entry.isIntersecting && !paused && !still;
      container.toggleAttribute("data-running", running);
      if (running) frame = requestAnimationFrame(tick);
      else leave();
    });
    observer.observe(container);
    if (!paused && !still) {
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      window.addEventListener("blur", leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      container.removeAttribute("data-running");
      resize.disconnect();
      observer.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
    };
  }, [paused, still]);

  return (
    <div ref={field}>
      <div className={styles.signature} role="img" aria-label="PlanCheck" />
      <div className={styles.wave}>
        <canvas ref={canvas} aria-hidden />
        {!still && <button aria-label={paused ? "Resume dot animation" : "Pause dot animation"}
          onClick={() => setPaused(!paused)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
      </div>
    </div>
  );
}
