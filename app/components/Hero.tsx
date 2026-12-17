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
  const coreId = `nf-core-${uid}`;
  const terrainId = `nf-terrain-${uid}`;
  const sonarLabel = locale === "es"
    ? (paused ? "Reanudar animación del sonar" : "Pausar animación del sonar")
    : (paused ? "Resume sonar animation" : "Pause sonar animation");

  // Three equally spaced wavefronts. Fade in/out at the cycle seam.
  // A shared scale for each group's two strokes keeps the glow aligned.
  const pulse = (delay: number): MotionProps => ({
    initial: false,
    animate: active
      ? { opacity: [0, 0.72, 0.42, 0], scale: [0.24, 0.43, 1.05, 1.72] }
      : { opacity: 0, scale: 1 },
    transition: active
      ? { duration: 9, ease: "linear", times: [0, 0.13, 0.55, 1], repeat: Infinity, delay }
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
    <section ref={sectionRef} aria-labelledby="nf-home-title" className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
      <div className="hero-halo relative isolate flex min-h-[540px] flex-col justify-center overflow-hidden rounded-[28px] border border-border/80 bg-card/70 sm:min-h-[600px] lg:min-h-[650px]">
        <svg aria-hidden="true" viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full opacity-60 dark:opacity-90">
          <defs><linearGradient id={`${terrainId}-relief`} x1="0" y1="0" x2="0.3" y2="1"><stop stopColor="hsl(var(--primary))" stopOpacity=".22"/><stop offset="1" stopColor="hsl(var(--background))" stopOpacity=".05"/></linearGradient></defs>
          {[0,1].map(side => <g key={side} transform={side ? "translate(1400 0) scale(-1 1)" : undefined}>
            {Array.from({length:24},(_,i)=>{const y=180+i*24;const d=`M-80 ${y} C 70 ${y-100-i*2}, 155 ${y-155+i*3}, 245 ${y-65} S 355 ${y+45}, 440 ${y+12} S 530 ${y-35}, 610 ${y+65}`;return <g key={i}><path d={`${d} L610 900 H-80 Z`} fill={`url(#${terrainId}-relief)`} opacity=".12"/><path d={d} fill="none" stroke="hsl(var(--primary))" strokeOpacity={.08+i*.005} strokeWidth=".85" vectorEffect="non-scaling-stroke"/><path d={d} transform="translate(0 2)" fill="none" stroke="hsl(var(--background))" strokeOpacity=".55" strokeWidth="1.5"/></g>})}
          </g>)}
        </svg>
        <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 z-0 opacity-25" />
        <div aria-hidden="true" className="nf-vignette pointer-events-none absolute inset-0 z-10" />
        <motion.div
          className="theme--carto map-surface pointer-events-none inset-0"
          style={{ position: "absolute", zIndex: 18 }}
          aria-hidden="true"
          {...mapAnimation}
        >
          {/* Decorative terrain contours, not navigational or geographical data. */}
          <svg viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 z-[2] h-full w-full">
            <defs>
              <linearGradient id={terrainId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.42" />
                <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.12" />
                <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <g fill="none" stroke={`url(#${terrainId})`} strokeWidth="1" opacity="0.65">
              {[0, 1, 2, 3, 4, 5, 6].map((index) => (
                <path
                  key={index}
                  d="M-100 486C-4 420 30 390 97 400S180 486 256 473 348 375 302 308 183 236 158 158 220 55 307 48"
                  transform={`translate(${index * 22} ${index * 12})`}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <path
                  key={index}
                  d="M1100 -105C1066 8 1010 61 1028 140S1172 207 1175 296 1088 391 1139 457 1302 477 1480 572"
                  transform={`translate(${index * 26} ${index * 13})`}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
            <g stroke="hsl(var(--primary))" fill="none" strokeWidth="0.85" opacity="0.25">
              <path d="M0 553C170 553 219 596 355 574S538 509 635 554 851 642 983 590 1180 550 1400 610" strokeDasharray="2 9" />
              <circle cx="355" cy="574" r="4" />
              <circle cx="983" cy="590" r="4" />
            </g>
          </svg>
        </motion.div>
        <div className="theme--sonar sonar-hud pointer-events-none inset-0 opacity-50" style={{ position: "absolute", zIndex: 20 }} aria-hidden="true" />
        <motion.div className="compass-rose rose-tr absolute z-[24] pointer-events-none" aria-hidden="true" {...compassAnimation} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[25] bg-[radial-gradient(ellipse_at_12%_75%,hsl(var(--primary)/0.06),transparent_48%),radial-gradient(ellipse_at_90%_10%,hsl(var(--accent)/0.07),transparent_45%)]" />

        <div className="theme--sonar pointer-events-none absolute inset-0 z-30" aria-hidden="true">
          <svg className="h-full w-full" viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id={strokeId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--nf-wave-stroke-1)" />
                <stop offset="48%" stopColor="var(--nf-wave-stroke-2)" />
                <stop offset="100%" stopColor="var(--nf-wave-stroke-1)" />
              </linearGradient>
              <radialGradient id={glowId} cx="50%" cy="45%" r="70%">
                <stop offset="0%" stopColor="var(--nf-wave-glow-1)" />
                <stop offset="72%" stopColor="var(--nf-wave-glow-2)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
              <radialGradient id={coreId}>
                <stop offset="0%" stopColor="var(--nf-wave-glow-1)" stopOpacity="0.85" />
                <stop offset="100%" stopColor="var(--nf-wave-glow-2)" stopOpacity="0" />
              </radialGradient>
              <filter id={blurId} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4" /></filter>
            </defs>
            <g transform="translate(520 270)">
              {/* Static atmospheric depth; never flashes or disappears. */}
              <circle r="255" fill={`url(#${glowId})`} opacity="0.18" />
              <circle r="110" fill={`url(#${coreId})`} opacity="0.36" />
              <g fill="none" stroke={`url(#${strokeId})`} strokeWidth="0.8" opacity="0.28">
                <circle r="100" />
                <circle r="185" strokeDasharray="2 7" />
                <circle r="270" />
              </g>
              <g stroke={`url(#${strokeId})`} strokeWidth="1" opacity="0.48" fill="none">
                <path d="M-14 0H14M0-14V14M-270-6v12M270-6v12M-6-270h12M-6 270h12" />
                <circle r="5" />
              </g>
              <circle r="2" fill="var(--nf-wave-stroke-1)" />
              {[-6, -3, 0].map((delay) => (
                <motion.g key={delay} style={{ originX: 0.5, originY: 0.5 }} {...pulse(delay)}>
                  <circle r="270" fill="none" stroke={`url(#${strokeId})`} strokeWidth="5" opacity="0.24" filter={`url(#${blurId})`} />
                  <circle r="270" fill="none" stroke={`url(#${strokeId})`} strokeWidth="1.45" />
                </motion.g>
              ))}
            </g>
          </svg>
        </div>

        {/* A quiet central scrim protects text contrast without replacing the map. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[35] bg-[radial-gradient(ellipse_at_center,hsl(var(--background)/0.64)_0%,hsl(var(--background)/0.24)_48%,transparent_76%)]" />

        <div aria-hidden="true" className="pointer-events-none absolute inset-4 z-[36] hidden rounded-[19px] border border-foreground/5 sm:block">
          <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-[19px] border-l border-t border-primary/25" />
          <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-[19px] border-b border-r border-primary/25" />
        </div>
        <div className="relative z-40 mx-auto w-full max-w-5xl px-5 pb-24 pt-16 text-center sm:px-10 sm:pb-28 sm:pt-24">
          <div className="mx-auto max-w-4xl">
            <div className="mb-7 inline-flex max-w-full items-center gap-2.5 rounded-full border border-primary/20 bg-background/80 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.18em] text-foreground sm:mb-8 sm:text-xs">
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)]" />
              {t("badge")}
            </div>

            <h1 id="nf-home-title" className="text-[clamp(2.75rem,8.4vw,7.5rem)] font-semibold leading-[0.98] tracking-[-0.06em]">
              <span className="block text-foreground">{t("title1")}</span>
              <span className="mt-1 block bg-gradient-to-r from-[#7928a1] via-[#6946be] to-[#087c95] bg-clip-text pb-[0.09em] text-transparent dark:from-[#d6a3fa] dark:via-[#b4b3fa] dark:to-[#6ce0ee]">
                {t("title2")}
              </span>
            </h1>

            <motion.p
              initial={reduce ? false : { y: 6 }}
              animate={{ y: 0 }}
              transition={{ duration: reduce ? 0 : 0.55, ease: EASE }}
              className="mx-auto mt-5 max-w-[38rem] text-pretty text-base font-normal leading-[1.65] text-foreground/85 sm:mt-6 sm:text-lg"
            >
              {t("description")}
            </motion.p>

            <motion.div
              initial={reduce ? false : { y: 10 }}
              animate={{ y: 0 }}
              transition={{ duration: reduce ? 0 : 0.65, delay: reduce ? 0 : 0.08, ease: EASE }}
              className="mx-auto mt-8 flex max-w-sm flex-col items-stretch justify-center gap-3 sm:mt-10 sm:max-w-none sm:flex-row sm:items-center"
            >
              <Link
                href={`/${locale}/rutas-magicas`}
                className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full border border-[#a9eaf0] bg-gradient-to-b from-[#b4eef0] to-[#86dbe5] px-6 py-3.5 text-sm font-semibold text-[#080f13] shadow-[0_4px_18px_-10px_#6ce0ee] transition-[background-color,box-shadow,transform] duration-300 hover:shadow-[0_8px_24px_-8px_#6ce0ee80] hover:opacity-100 active:scale-[0.98] motion-reduce:transform-none sm:px-7 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none"
              >
                <Compass aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
                <span>{t("magicalRoutes")}</span>
                <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
              </Link>
              <Link
                href={`/${locale}/shuttles`}
                className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full border border-foreground/20 bg-background/80 px-6 py-3.5 text-sm font-medium text-foreground transition-[background-color,border-color,transform] duration-300 hover:border-primary/60 hover:bg-card hover:opacity-100 active:scale-[0.98] motion-reduce:transform-none sm:px-7 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none"
              >
                <Bus aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
                <span>{t("shuttles")}</span>
              </Link>
            </motion.div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 px-5 pb-4 sm:px-8 sm:pb-5">
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Atitlán · Guatemala</span>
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
