"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bus, Compass } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

/**
 * Premium expedition concept. Scoped to the public home page.
 * Keep the existing i18n keys and destination routes intact.
 */
export default function Hero() {
  const t = useTranslations("Hero");
  const locale = useLocale();

  return (
    <section
      aria-labelledby="nf-home-title"
      className="nf-page-safe-loose mx-auto max-w-[1600px] px-3 sm:px-6 lg:px-8"
    >
      <div className="relative isolate flex min-h-[min(700px,calc(100svh-5rem))] flex-col justify-end overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#080f13] text-[#f0f1e9] sm:rounded-[2rem]">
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

        <div className="relative flex flex-1 flex-col justify-end px-6 pb-9 pt-28 sm:px-10 sm:pb-14 lg:px-16 lg:pb-20 lg:pt-40">
          <div className="mb-auto flex items-center gap-3 pb-14 text-xs font-medium uppercase tracking-[0.22em] text-[#d7e7df]">
            <span aria-hidden="true" className="h-px w-8 bg-[#75d5c7]" />
            {t("badge")}
          </div>

          <h1 id="nf-home-title" className="max-w-4xl text-[clamp(3rem,8.5vw,8rem)] font-semibold leading-[0.94] tracking-[-0.065em] text-[#f0f1e9]">
            <span className="block">{t("title1")}</span>
            <span className="block font-light text-[#a4e0d5]">{t("title2")}</span>
          </h1>
          <p className="mt-7 max-w-[34rem] text-base leading-relaxed text-[#e1e8e3] sm:text-lg">
            {t("description")}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href={`/${locale}/rutas-magicas`}
              className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full bg-[#a4e0d5] px-6 py-3.5 text-sm font-semibold text-[#080f13] transition-colors hover:bg-[#c4f3e9] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
            >
              <Compass aria-hidden="true" className="h-4 w-4 shrink-0" />
              {t("magicalRoutes")}
              <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
            </Link>
            <Link
              href={`/${locale}/shuttles`}
              className="inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full border border-white/40 bg-[#080f13]/65 px-6 py-3.5 text-sm font-medium text-[#f0f1e9] transition-colors hover:border-white hover:bg-[#080f13] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
            >
              <Bus aria-hidden="true" className="h-4 w-4 shrink-0" />
              {t("shuttles")}
            </Link>
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-4 border-t border-white/15 bg-[#080f13]/75 px-6 py-4 text-[11px] font-medium uppercase tracking-[0.16em] text-[#c4d6ce] sm:px-10 lg:px-16">
          <span>Lago de Atitlán · Guatemala</span>
          <Compass aria-hidden="true" className="h-5 w-5 shrink-0 text-[#a4e0d5]" />
        </div>
      </div>
    </section>
  );
}
