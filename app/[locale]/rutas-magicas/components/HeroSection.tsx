"use client";

import { ArrowDown, ArrowUpRight, Bus, Compass } from "lucide-react";
import Link from "next/link";
import SearchBar from "./SearchBar";
import { useLocale, useTranslations } from "next-intl";

export default function HeroSection({
  onSearch,
  searchQuery = "",
}: {
  onSearch?: (query: string) => void;
  searchQuery?: string;
}) {
  const t = useTranslations("Routes");
  const locale = useLocale();

  return (
    <section aria-labelledby="nf-routes-title" className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
      <div className="relative isolate overflow-hidden rounded-[28px] border border-border/80 bg-card/70">
        <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 opacity-35" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_40%,hsl(var(--primary)/0.09),transparent_60%)]" />
        <div className="relative grid min-h-[440px] items-center gap-8 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:px-14 lg:py-20">
          <div className="relative z-10 min-w-0">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/80 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-foreground sm:text-xs">
              <Compass aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
              {t("badge")}
            </div>
            <h1 id="nf-routes-title" className="text-[clamp(2.55rem,6vw,5.75rem)] font-semibold leading-[1.03] tracking-[-0.06em]">
              <span className="block text-foreground">{t("titleTop")}</span>
              <span className="block bg-gradient-to-r from-[#7928a1] via-[#6946be] to-[#087c95] bg-clip-text pb-[0.09em] text-transparent dark:from-[#d6a3fa] dark:via-[#b4b3fa] dark:to-[#6ce0ee]">{t("titleGradient")}</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-foreground/80 sm:text-lg">{t("description")}</p>

            <div className="mt-8 max-w-xl">
              <SearchBar onSearch={(query) => onSearch?.(query)} value={searchQuery} placeholder={t("search")} />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="#destinos" className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-5 text-sm font-semibold text-[#080f13] transition-colors hover:bg-[#b4eef0] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none">
                {t("btnExplore")}
                <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
              <Link href={`/${locale}/shuttles`} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-border bg-background/70 px-5 text-sm font-medium text-foreground hover:border-primary/60 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                <Bus aria-hidden="true" className="h-4 w-4 shrink-0" />{t("btnHow")}
                <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>

          {/* Abstract cartographic illustration, not a geographic map. */}
          <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-[440px] lg:block">
            <svg viewBox="0 0 440 440" fill="none" className="h-full w-full text-primary">
              <g stroke="currentColor" strokeWidth="0.8" opacity="0.25">
                {[0, 1, 2, 3, 4, 5].map(i => (
                  <path key={i} d="M-20 254C30 182 102 215 114 135S174 15 268 43 343 145 400 141 461 115 475 115" transform={`translate(${i * 13} ${i * 19})`} />
                ))}
                {[68, 111, 155, 195].map(r => <circle key={r} cx="220" cy="220" r={r} strokeDasharray={r === 111 ? "2 7" : undefined} />)}
                <path d="M220 13V427M13 220H427" strokeDasharray="2 8" />
              </g>
              <path d="M70 317C132 284 144 313 180 243S256 189 279 137 331 99 371 72" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 6" opacity="0.75" />
              <g stroke="currentColor" strokeWidth="1.5">
                {[[70, 317], [180, 243], [279, 137], [371, 72]].map(([x, y]) => (
                  <g key={x}><circle cx={x} cy={y} r="10" opacity="0.35" /><circle cx={x} cy={y} r="3" fill="currentColor" /></g>
                ))}
              </g>
              <circle cx="220" cy="220" r="22" stroke="currentColor" opacity="0.55" />
              <path d="M220 207V233M207 220H233" stroke="currentColor" opacity="0.65" />
            </svg>
            <span className="absolute bottom-4 right-4 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">Guatemala · GT</span>
          </div>
        </div>
      </div>
    </section>
  );
}
