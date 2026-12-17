"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStillness } from "@/components/iso/live";
import styles from "./film-player.module.css";

const tau = 2 * Math.PI;
function ease(x: number) {
  const n = Math.min(1, Math.max(0, x));
  return n * n * (3 - 2 * n);
}

// Match the 36-unit pitch of the motion kit's 1920 × 1080 contour field.
function draw(ctx: CanvasRenderingContext2D, seconds: number) {
  const phase = seconds * tau / 6;
  ctx.clearRect(0, 0, 1920, 1080);
  function dot(x: number, y: number, r: number, opacity: number, color = "#f5f4ef") {
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.arc(960 + x * 36, 540 + y * 36, r, 0, tau);
    ctx.fill();
  }
  for (let x = -26.5; x < 27; x++) {
    for (let y = -14.5; y < 15; y++) {
      const angle = Math.atan2(y, x);
      const distance = Math.hypot(x, y);
      const radius = distance + 1.4 * Math.cos(angle * 3 + phase) + .8 * Math.sin(angle * 5 - phase);
      const wave = .5 + .5 * Math.cos(radius * .65 - phase);
      const border = ease((distance - 6.6) / 5.4);
      const pulse = wave ** 3;
      const k = wave ** 5;
      if (border < 1) dot(x, y, 2.4 + 5.8 * pulse, (1 - border) * (.025 + .29 * pulse));
      if (border > 0) dot(x, y, 2.8 + 6.6 * k, border * (.15 + .71 * k));
      if (k > .65 && border > 0) dot(x, y, 2.8 + 6.6 * k, border * ease((k - .65) / .35), "#ff8853");
    }
  }
}

export function ContourField({ suspended }: { suspended: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const [paused, setPaused] = useState(false);
  const still = useStillness();

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    draw(ctx, elapsed.current);
    if (still || paused || suspended || !window.IntersectionObserver) return;

    let id: number;
    let last = 0;
    function tick(now: number) {
      if (now - last >= 32) {
        elapsed.current += Math.min(now - last, 66) / 1000;
        draw(ctx!, elapsed.current);
        last = now;
      }
      id = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      if (entry.isIntersecting) id = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { cancelAnimationFrame(id); observer.disconnect(); };
  }, [paused, still, suspended]);

  return (
    <>
      <canvas ref={canvas} width="1920" height="1080" aria-hidden />
      <div className={styles.mark} aria-hidden />
      {!still && <button className={styles.motion} aria-label={paused ? "Resume contour animation" : "Pause contour animation"}
        onClick={() => setPaused(!paused)}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>}
    </>
  );
}
