"use client";

import { motion, type MotionProps, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowUpRight, Compass, Bus, Pause, Play } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations, useLocale } from "next-intl";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function Hero() {
  const t = useTranslations("Hero");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: "some" });
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const sync = () => setPageVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  const active = !reduce && !paused && inView && pageVisible;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const strokeId = `nf-stroke-${uid}`;
  const glowId = `nf-glow-${uid}`;
  const blurId = `nf-soft-${uid}`;
  const sonarLabel = locale === "es"
    ? (paused ? "Reanudar animación del sonar" : "Pausar animación del sonar")
    : (paused ? "Resume sonar animation" : "Pause sonar animation");

  // Preserve the original expanding rings, with a softer continuous rhythm.
  const ring = (delay: number): MotionProps => ({
    initial: false,
    animate: active
      ? { opacity: [0.36, 0.23, 0], scale: [0.58, 1.12, 1.9] }
      : { opacity: 0.23, scale: 1 },
    transition: active
      ? { duration: 8.2, ease: EASE, repeat: Infinity, repeatDelay: 0.6, delay }
      : { duration: 0 },
  });

  const glow = (delay: number): MotionProps => ({
    initial: false,
    animate: active
      ? { opacity: [0.21, 0.12, 0], scale: [0.52, 1.08, 1.85] }
      : { opacity: 0.12, scale: 1 },
    transition: active
      ? { duration: 8.2, ease: EASE, repeat: Infinity, repeatDelay: 0.6, delay }
      : { duration: 0 },
  });

  const mapAnimation: MotionProps = {
    initial: false,
    animate: active ? { scale: [1.01, 1, 1.01] } : { scale: 1 },
    transition: active ? { duration: 24, repeat: Infinity, ease: "easeInOut" } : { duration: 0 },
  };

  const compassAnimation: MotionProps = {
    initial: false,
    animate: active ? { rotate: [0, 10, 0] } : { rotate: 0 },
    transition: active ? { duration: 80, repeat: Infinity, ease: "linear" } : { duration: 0 },
  };

  return (
    <section ref={sectionRef} aria-labelledby="nf-home-title" className="nf-page-safe-loose mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8">
      <div className="hero-halo relative isolate flex min-h-[540px] flex-col justify-center overflow-hidden rounded-[28px] border border-border/80 bg-card/70 sm:min-h-[600px] lg:min-h-[650px]">
        <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 z-0 opacity-70" />
        <div aria-hidden="true" className="nf-vignette pointer-events-none absolute inset-0 z-10" />
        <motion.div className="theme--carto map-surface pointer-events-none absolute inset-0 z-[18]" aria-hidden="true" {...mapAnimation} />
        <div className="theme--sonar sonar-hud pointer-events-none absolute inset-0 z-20 opacity-60" aria-hidden="true" />
        <motion.div className="compass-rose rose-tr absolute z-[24] pointer-events-none" aria-hidden="true" {...compassAnimation} />

        <div className="theme--sonar pointer-events-none absolute inset-0 z-30" aria-hidden="true">
          <svg className="h-full w-full" viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id={strokeId} cx="50%" cy="45%" r="65%">
                <stop offset="0%" stopColor="var(--nf-wave-stroke-1)" />
                <stop offset="68%" stopColor="var(--nf-wave-stroke-2)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
              <radialGradient id={glowId} cx="50%" cy="45%" r="70%">
                <stop offset="0%" stopColor="var(--nf-wave-glow-1)" />
                <stop offset="72%" stopColor="var(--nf-wave-glow-2)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
              <filter id={blurId}><feGaussianBlur stdDeviation="7" /></filter>
            </defs>
            <g transform="translate(520 270)">
              <motion.circle r={160} fill={`url(#${glowId})`} filter={`url(#${blurId})`} {...glow(0.1)} />
              <motion.circle r={260} fill={`url(#${glowId})`} filter={`url(#${blurId})`} {...glow(1.2)} />
              <motion.circle r={160} fill="none" stroke={`url(#${strokeId})`} strokeWidth={1.6} {...ring(0)} />
              <motion.circle r={235} fill="none" stroke={`url(#${strokeId})`} strokeWidth={1.4} {...ring(0.9)} />
              <motion.circle r={320} fill="none" stroke={`url(#${strokeId})`} strokeWidth={1.2} {...ring(1.8)} />
            </g>
          </svg>
        </div>

        {/* A quiet central scrim protects text contrast without replacing the map. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[35] bg-[radial-gradient(ellipse_at_center,hsl(var(--background)/0.72)_0%,hsl(var(--background)/0.32)_48%,transparent_76%)]" />

        <div className="relative z-40 mx-auto w-full max-w-5xl px-5 py-20 text-center sm:px-10 sm:py-24">
          <div className="mx-auto max-w-4xl">
            <div className="mb-7 inline-flex max-w-full items-center gap-2 rounded-full border border-border/80 bg-background/70 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-foreground sm:text-xs">
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)]" />
              {t("badge")}
            </div>

            <h1 id="nf-home-title" className="text-[clamp(3rem,8.4vw,7.5rem)] font-semibold leading-[0.94] tracking-[-0.065em]">
              <span className="block text-foreground">{t("title1")}</span>
              <span className="mt-1 block bg-gradient-to-r from-[#7928a1] via-[#6946be] to-[#087c95] bg-clip-text pb-2 text-transparent dark:from-[#d6a3fa] dark:via-[#b4b3fa] dark:to-[#6ce0ee]">
                {t("title2")}
              </span>
            </h1>

            <motion.p
              initial={reduce ? false : { y: 6 }}
              animate={{ y: 0 }}
              transition={{ duration: reduce ? 0 : 0.55, ease: EASE }}
              className="mx-auto mt-5 max-w-xl text-pretty text-base font-normal leading-relaxed text-foreground/85 sm:text-lg"
            >
              {t("description")}
            </motion.p>

            <motion.div
              initial={reduce ? false : { y: 10 }}
              animate={{ y: 0 }}
              transition={{ duration: reduce ? 0 : 0.65, delay: reduce ? 0 : 0.08, ease: EASE }}
              className="mx-auto mt-9 flex max-w-md flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center"
            >
              <Link
                href={`/${locale}/rutas-magicas`}
                className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full bg-[#97e5ec] px-6 py-3.5 text-sm font-semibold text-[#080f13] transition-colors duration-300 hover:bg-[#c0f4f5] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none"
              >
                <Compass aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
                <span>{t("magicalRoutes")}</span>
                <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
              </Link>
              <Link
                href={`/${locale}/shuttles`}
                className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full border border-border bg-background/75 px-6 py-3.5 text-sm font-medium text-foreground transition-colors duration-300 hover:border-primary/60 hover:bg-card hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none"
              >
                <Bus aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
                <span>{t("shuttles")}</span>
              </Link>
            </motion.div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 px-5 pb-4 sm:px-8 sm:pb-5">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Atitlán · Guatemala</span>
          {!reduce && (
            <button type="button" aria-label={sonarLabel} title={sonarLabel} onClick={() => setPaused(value => !value)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background/70 text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none">
              {paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
