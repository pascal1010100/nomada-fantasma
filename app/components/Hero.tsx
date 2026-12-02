"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bus, Compass, Pause, Play } from "lucide-react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

/**
 * Premium expedition concept. Scoped to the public home page.
 * Keep the existing i18n keys and destination routes intact.
 */
export default function Hero() {
  const t = useTranslations("Hero");
  const locale = useLocale();
  const reduceMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const inView = useInView(heroRef, { amount: "some" });
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  const active = !reduceMotion && !paused && inView && pageVisible;
  const sonarLabel = locale === "es"
    ? (paused ? "Reanudar sonar" : "Pausar sonar")
    : (paused ? "Resume sonar" : "Pause sonar");

  return (
    <section
      ref={heroRef}
      aria-labelledby="nf-home-title"
      className="nf-page-safe-loose mx-auto max-w-[1600px] px-3 sm:px-6 lg:px-8"
    >
      <div className="relative isolate flex min-h-[min(700px,calc(100svh-5rem))] flex-col justify-end overflow-hidden rounded-[var(--nf-exp-radius)] border border-white/10 bg-[var(--nf-exp-ink)] text-[var(--nf-exp-text)] sm:rounded-[2rem]">
        <Image
          src="/images/rutas/atitlan.jpg"
          alt=""
          fill
          priority
          sizes="(max-width: 1600px) 100vw, 1600px"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(8,15,19,0.12)_0%,rgba(8,15,19,0.5)_38%,#080f13_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(8,15,19,0.88),rgba(8,15,19,0.36)_55%,transparent_100%)] lg:block"
        />

        {/* A quiet cartographic signature: static rings plus animated sonar pulses. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-22%] top-[2%] aspect-square w-[88%] max-w-[650px] opacity-70 sm:right-[-8%] sm:top-[-8%] lg:right-[-4%] lg:top-[0%] lg:w-[53%]"
        >
          <svg viewBox="0 0 480 480" fill="none" className="h-full w-full">
            <g stroke="var(--nf-exp-accent)" strokeWidth="0.7">
              <circle cx="240" cy="240" r="76" opacity="0.34" />
              <circle cx="240" cy="240" r="130" opacity="0.26" />
              <circle cx="240" cy="240" r="185" opacity="0.19" strokeDasharray="2 6" />
              <path d="M240 38v23m0 358v23M38 240h23m358 0h23" opacity="0.6" />
              <path d="M240 225v30m-15-15h30" opacity="0.65" />
            </g>
            <circle cx="240" cy="240" r="3" fill="var(--nf-exp-accent)" />
            {active && [0, 2.4, 4.8].map((delay) => (
              <motion.circle
                key={delay}
                cx="240"
                cy="240"
                r="190"
                stroke="var(--nf-exp-accent)"
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
                style={{ transformOrigin: "240px 240px", transformBox: "view-box" }}
                initial={{ scale: 0.16, opacity: 0 }}
                animate={{ scale: [0.16, 0.26, 1.12], opacity: [0, 0.65, 0] }}
                transition={{ duration: 7.2, delay, repeat: Infinity, ease: "linear", times: [0, 0.12, 1] }}
              />
            ))}
          </svg>
        </div>

        <div className="relative flex flex-1 flex-col justify-end px-6 pb-9 pt-28 sm:px-10 sm:pb-14 lg:px-16 lg:pb-20 lg:pt-40">
          <div className="mb-auto flex items-center gap-3 pb-14 text-xs font-medium uppercase tracking-[0.22em] text-[#d7e7df]">
            <span aria-hidden="true" className="h-px w-8 bg-[var(--nf-exp-accent-strong)]" />
            {t("badge")}
          </div>

          <h1 id="nf-home-title" className="max-w-4xl text-[length:var(--nf-exp-display)] font-semibold leading-[0.94] tracking-[-0.065em] text-[var(--nf-exp-text)]">
            <span className="block">{t("title1")}</span>
            <span className="block font-light text-[var(--nf-exp-accent)]">{t("title2")}</span>
          </h1>
          <motion.p initial={reduceMotion ? false : { y: 8 }} animate={{ y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }} className="mt-7 max-w-[34rem] text-base leading-relaxed text-[var(--nf-exp-copy)] sm:text-lg">
            {t("description")}
          </motion.p>

          <motion.div initial={reduceMotion ? false : { y: 12 }} animate={{ y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.65, delay: reduceMotion ? 0 : 0.08, ease: [0.22, 1, 0.36, 1] }} className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href={`/${locale}/rutas-magicas`}
              className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full bg-[var(--nf-exp-accent)] px-6 py-3.5 text-sm font-semibold text-[var(--nf-exp-ink)] transition-colors duration-[var(--nf-exp-duration)] hover:bg-[var(--nf-exp-accent-hover)] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
            >
              <Compass aria-hidden="true" className="h-4 w-4 shrink-0" />
              {t("magicalRoutes")}
              <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
            </Link>
            <Link
              href={`/${locale}/shuttles`}
              className="inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full border border-white/40 bg-[#080f13]/65 px-6 py-3.5 text-sm font-medium text-[var(--nf-exp-text)] transition-colors duration-[var(--nf-exp-duration)] hover:border-white hover:bg-[var(--nf-exp-ink)] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
            >
              <Bus aria-hidden="true" className="h-4 w-4 shrink-0" />
              {t("shuttles")}
            </Link>
          </motion.div>
        </div>

        <div className="relative flex items-center justify-between gap-4 border-t border-white/15 bg-[#080f13]/75 px-6 py-4 text-[11px] font-medium uppercase tracking-[0.16em] text-[#c4d6ce] sm:px-10 lg:px-16">
          <span>Lago de Atitlán · Guatemala</span>
          {!reduceMotion ? (
            <button
              type="button"
              aria-label={sonarLabel}
              title={sonarLabel}
              onClick={() => setPaused((value) => !value)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-[var(--nf-exp-accent)] transition-colors duration-[var(--nf-exp-duration)] hover:bg-white/10 motion-reduce:transition-none"
            >
              {paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
            </button>
          ) : <Compass aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--nf-exp-accent)]" />}
        </div>
      </div>
    </section>
  );
}
