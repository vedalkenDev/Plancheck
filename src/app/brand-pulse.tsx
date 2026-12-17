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

function draw(ctx: CanvasRenderingContext2D, width: number, height: number, phase: number) {
  ctx.clearRect(0, 0, width, height);
  // Each dot pitch on the 696-unit lockup spans two columns here.
  const pitch = Math.max(5, width * 5 / 696);
  const rows = Math.floor(height / pitch);
  for (let column = 0; column * pitch < width; column++) {
    const x = column * pitch;
    const u = x / width;
    const ridge = .48 - .23 * Math.cos(u * tau * 1.3 + .33 * Math.sin(phase))
      + .08 * Math.sin(u * tau * 2 + phase);
    for (let row = 0; row < rows; row++) {
      const v = (row + .5) / rows;
      const distance = v - ridge;
      const contour = .5 + .5 * Math.cos(29 * distance - phase + 3 * u);
      const power = Math.exp(-8 * distance ** 2) * (.16 + .84 * contour ** 3)
        * Math.min(1, 6 * v, 6 * (1 - v));
      ctx.beginPath();
      ctx.fillStyle = tones[Math.round(power * 63)];
      ctx.globalAlpha = .07 + power * .92;
      ctx.arc(x, (row + .5) * pitch, pitch * (.115 + .335 * power), 0, tau);
      ctx.fill();
    }
  }
}

export function FooterPulse() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const [paused, setPaused] = useState(false);
  const still = useStillness();

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let width = 0, height = 0, frame = 0, last = 0;
    const resize = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      const scale = Math.min(window.devicePixelRatio, 2);
      el.width = Math.round(width * scale);
      el.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(ctx, width, height, elapsed.current * tau / 6000);
    });
    resize.observe(el);
    const tick = (now: number) => {
      if (now - last >= 32) {
        elapsed.current += Math.min(now - last, 66);
        draw(ctx, width, height, elapsed.current * tau / 6000);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting && !paused && !still) frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); observer.disconnect(); };
  }, [paused, still]);

  return (
    <div className={styles.wave}>
      <canvas ref={canvas} aria-hidden />
      {!still && <button aria-label={paused ? "Resume dot animation" : "Pause dot animation"}
        onClick={() => setPaused(!paused)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
    </div>
  );
}
