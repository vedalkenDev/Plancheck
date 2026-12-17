"use client";

import { useEffect, useRef } from "react";
import { useStillness } from "@/components/iso/live";
import styles from "./landing.module.css";

export function PavilionMotion() {
  const ref = useRef<HTMLVideoElement>(null);
  const still = useStillness();

  useEffect(() => {
    const video = ref.current;
    if (!video || still || !window.IntersectionObserver) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.4) return;
      observer.disconnect();
      video.src = "/brand/pavilion.mp4";
      video.play().catch(() => video.removeAttribute("src"));
    }, { threshold: 0.4 });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.removeAttribute("src");
      video.load();
    };
  }, [still]);

  return (
    <video ref={ref} className={styles.pavilion} width={910} height={658}
      poster="/brand/pavilion.webp" preload="none" muted playsInline aria-hidden />
  );
}
