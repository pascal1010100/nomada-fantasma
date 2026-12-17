"use client";

import { ArrowDown, ArrowUpRight, Compass } from "lucide-react";
import Link from "next/link";
import SearchBar from "./SearchBar";
import { useLocale, useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";

const ease: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function HeroSection({
  onSearch,
  searchQuery = "",
}: {
  onSearch?: (query: string) => void;
  searchQuery?: string;
}) {
  const t = useTranslations("Routes");
  const locale = useLocale();
  const reduce = useReducedMotion();

  return (
    <section aria-labelledby="nf-routes-title" className="relative isolate flex min-h-[min(480px,65svh)] sm:min-h-[min(660px,72svh)] items-center justify-center overflow-hidden">
      {/* Full-width atmosphere instead of a boxed illustration. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_32%,hsl(var(--accent)/0.09),transparent_54%),radial-gradient(ellipse_at_10%_62%,hsl(var(--primary)/0.08),transparent_42%),radial-gradient(ellipse_at_94%_16%,hsl(var(--accent)/0.08),transparent_40%)]" />
      <div aria-hidden="true" className="nf-grid pointer-events-none" style={{ opacity: 0.17, maskImage: "radial-gradient(ellipse 72% 60% at 50% 42%, black 8%, rgba(0,0,0,0.7) 55%, transparent 100%)" }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block" style={{ maskImage: "linear-gradient(to bottom, transparent, black 22%, black 62%, transparent 98%)" }}>
        <svg viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" fill="none" className="h-full w-full text-primary">
          <g stroke="currentColor" strokeWidth="0.75" opacity="0.21">
            {[0,1,2,3,4,5,6,7].map(i => (
              <path key={i} d="M-145 110C20 85 94 168 67 272S-9 396 58 489 175 584 132 695 71 782 52 820" transform={`translate(${i * 27} ${i * 8})`} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <g stroke="hsl(var(--accent))" strokeWidth="0.75" opacity="0.19">
            {[0,1,2,3,4,5,6,7].map(i => (
              <path key={i} d="M1480-70C1350 33 1362 128 1415 196S1450 332 1359 390 1223 514 1314 609 1460 728 1420 820" transform={`translate(${-i * 26} ${i * 5})`} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        </svg>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--background)/0.68),transparent_68%)]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-8 pt-7 text-center sm:px-10 sm:pb-16 sm:pt-14">
        <div className="mb-4 sm:mb-6 inline-flex items-center gap-2.5 rounded-full border border-primary/20 bg-background/70 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.18em] text-foreground sm:text-xs">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)]" />
          {t("badge")}
        </div>
        <h1 id="nf-routes-title" className="text-[clamp(2rem,7.5vw,6.5rem)] font-semibold leading-[1.03] tracking-[-0.06em]">
          <span className="block text-foreground">{t("titleTop")}</span>
          <span className="mt-1 block bg-gradient-to-r from-[#7928a1] via-[#6946be] to-[#087c95] bg-clip-text pb-[0.09em] text-transparent dark:from-[#d6a3fa] dark:via-[#b4b3fa] dark:to-[#6ce0ee]">{t("titleGradient")}</span>
        </h1>
        <motion.p initial={reduce ? false : { y: 6 }} animate={{ y: 0 }} transition={{ duration: reduce ? 0 : 0.5, ease }} className="mx-auto mt-5 max-w-[38rem] text-pretty text-base leading-[1.65] text-foreground/80 sm:text-lg">
          {t("description")}
        </motion.p>

        <div className="mx-auto mt-7 max-w-[36rem] sm:mt-9">
          <SearchBar onSearch={(query) => onSearch?.(query)} value={searchQuery} placeholder={t("search")} />
        </div>

        <motion.div initial={reduce ? false : { y: 8 }} animate={{ y: 0 }} transition={{ duration: reduce ? 0 : 0.55, ease }} className="mx-auto mt-2 flex max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <Link href="#destinos" className="group touch-manipulation active:opacity-80 inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full border border-[#a9eaf0] bg-gradient-to-b from-[#b4eef0] to-[#86dbe5] px-6 text-sm font-semibold text-[#080f13] shadow-[0_4px_18px_-10px_#6ce0ee] transition-shadow hover:shadow-[0_8px_24px_-8px_#6ce0ee80] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none">
            <Compass aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            {t("btnExplore")}
            <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
          </Link>
          <Link href={`/${locale}/shuttles`} className="group touch-manipulation active:opacity-80 inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full border border-foreground/20 bg-background/70 px-6 text-sm font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-card hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none">
            {t("btnHow")}
            <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
          </Link>
        </motion.div>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-20 bg-gradient-to-b from-transparent to-background" />
    </section>
  );
}
