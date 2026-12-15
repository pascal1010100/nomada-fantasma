"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import styles from "./HomeJourney.module.css";

/** The photograph is always the baseline. The optional scene is loaded on view. */
export default function HomeLandscape({ image, chapter, paused }: { image: string; chapter: number; paused: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = root.current;
    const photo = poster.current;
    const surface = canvas.current;
    if (!host || !photo || !surface || paused || typeof window.matchMedia !== "function") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let loading = false;
    let near = false;
    const clear = () => {
      dispose?.();
      dispose = undefined;
      surface.dataset.ready = "false";
    };
    const start = async () => {
      if (cancelled || preference.matches || !near || loading || dispose) return;
      loading = true;
      surface.dataset.enhancement = "loading";
      try {
        const { createLandscape } = await import("./home-landscape");
        await photo.decode();
        if (!cancelled && !preference.matches) dispose = createLandscape(surface, photo, host);
      } catch {
        // A blocked GPU, image failure, or low-power browser keeps the poster.
        surface.dataset.ready = "false";
        surface.dataset.enhancement = "poster";
      } finally { loading = false; }
    };
    const onPreference = () => { if (preference.matches) clear(); else void start(); };
    const observer = new IntersectionObserver(entries => {
      near = entries.some(entry => entry.isIntersecting);
      if (near) void start();
    }, { rootMargin: "100px" });
    const onLoad = () => { void start(); };
    photo.addEventListener("load", onLoad);
    observer.observe(host);
    preference.addEventListener("change", onPreference);
    return () => {
      cancelled = true;
      observer.disconnect();
      photo.removeEventListener("load", onLoad);
      preference.removeEventListener("change", onPreference);
      clear();
    };
  }, [image, paused]);

  return (
    <div ref={root} className={styles.landscape} data-landscape-chapter={chapter} aria-hidden="true">
      <Image ref={poster} src={image} alt="" fill sizes="100vw" className={styles.photo} data-landscape-poster />
      <canvas ref={canvas} className={styles.canvas} data-ready="false" />
      <div className={styles.atmosphere} />
      <div className={styles.terrain}>
        <svg viewBox="0 0 1200 800" fill="none" preserveAspectRatio="xMidYMid slice">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <path key={i} d="M-180 580C110 230 280 840 540 470S880 70 1380 390" transform={"translate(0 " + i * 21 + ")"} />
          ))}
          <circle cx="930" cy="390" r="125" /><circle cx="930" cy="390" r="215" />
          <path d="M0 390H1200M930 0V800" strokeDasharray="2 12" />
        </svg>
      </div>
    </div>
  );
}
