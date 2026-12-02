"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Bus, Compass, Map, ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

const MotionLink = motion.create(Link);

export default function HomeConversionSections() {
  const t = useTranslations("HomeConversion");
  const locale = useLocale();
  const reduceMotion = useReducedMotion();

  const quickCards = [
    {
      key: "tours",
      icon: Compass,
      href: `/${locale}/rutas-magicas`,
      title: t("quick.cards.tours.title"),
      desc: t("quick.cards.tours.desc"),
      cta: t("quick.cards.tours.cta"),
    },
    {
      key: "shuttles",
      icon: Bus,
      href: `/${locale}/shuttles`,
      title: t("quick.cards.shuttles.title"),
      desc: t("quick.cards.shuttles.desc"),
      cta: t("quick.cards.shuttles.cta"),
    },
    {
      key: "map",
      icon: Map,
      href: `/${locale}/mapa?town=san-pedro`,
      title: t("quick.cards.map.title"),
      desc: t("quick.cards.map.desc"),
      cta: t("quick.cards.map.cta"),
    },
  ];

  return (
    <section aria-labelledby="nf-discovery-title" className="mx-auto mb-24 mt-12 max-w-[1440px] px-4 sm:mt-20 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="mb-8 flex items-center gap-3 sm:mb-12">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/20 to-primary/40" />
        <span className="grid h-6 w-6 place-items-center rounded-full border border-primary/30"><span className="h-1.5 w-1.5 rounded-full bg-primary" /></span>
        <span className="h-px flex-1 bg-gradient-to-r from-primary/40 via-primary/20 to-transparent" />
      </div>
      <div className="mb-8 grid gap-4 px-1 sm:px-2 lg:grid-cols-2 lg:items-end">
        <h2 id="nf-discovery-title" className="max-w-2xl text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-[1.08] tracking-[-0.045em] text-foreground">
          {t("quick.title")}
        </h2>
        <p className="max-w-lg text-base leading-relaxed text-muted-foreground lg:justify-self-end">
          {t("quick.desc")}
        </p>
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]">
        {quickCards.map((card, index) => {
          const Icon = card.icon;
          const featured = card.key === "tours";
          return (
            <MotionLink
              key={card.key}
              href={card.href}
              initial={reduceMotion ? false : { y: 10 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : index * 0.06, ease: [0.22, 1, 0.36, 1] }}
              className={`group relative isolate flex min-h-[270px] flex-col overflow-hidden rounded-[24px] border p-6 transition-colors duration-300 hover:border-primary/60 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none sm:p-8 lg:min-h-[350px] ${featured ? "md:col-span-2 lg:col-span-1 border-white/15 bg-[#091221] text-[#f0f5fa]" : "border-border/80 bg-card text-foreground"}`}
            >
              {featured ? (
                <>
                  <Image
                    src="/images/rutas/atitlan.jpg"
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 42vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.04] group-focus-visible:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none"
                  />
                  <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,18,33,0.58),rgba(9,18,33,0.38)_25%,#091221_100%)]" />
                </>
              ) : (
                <>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,hsl(var(--primary)/0.09),transparent_65%),radial-gradient(ellipse_at_0%_100%,hsl(var(--accent)/0.06),transparent_70%)]" />
                <div aria-hidden="true" className="nf-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(135deg,transparent,black)]" />
                <svg aria-hidden="true" viewBox="0 0 300 220" fill="none" className="pointer-events-none absolute right-[-25px] top-[-20px] h-auto w-[75%] max-w-[320px] text-primary opacity-30">
                  {card.key === "map" ? (
                    <g stroke="currentColor" strokeWidth="0.8">
                      {[0, 16, 32, 48, 64].map((offset) => (
                        <ellipse key={offset} cx="205" cy="65" rx={40 + offset} ry={23 + offset} transform="rotate(-30 205 65)" />
                      ))}
                      <path d="M35 180L100 123l75 16 70-72" strokeDasharray="4 5" strokeWidth="1.5" />
                      <circle cx="175" cy="139" r="4" fill="currentColor" />
                    </g>
                  ) : (
                    <g stroke="currentColor" strokeWidth="1">
                      <path d="M0 190C120 190 15 30 165 65S280 50 300 0" strokeDasharray="4 5" />
                      <path d="M0 205C145 205 40 44 170 80S295 62 315 12" />
                      <circle cx="165" cy="65" r="5" fill="currentColor" />
                      <circle cx="165" cy="65" r="14" opacity="0.7" />
                    </g>
                  )}
                </svg>
                </>
              )}

              <div aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-60 transition-opacity group-hover:opacity-100 motion-reduce:transition-none" />
              <div className="relative mb-14 flex items-center justify-between gap-3 lg:mb-auto">
                <span className={`inline-flex items-center gap-2.5 text-xs font-medium uppercase tracking-[0.16em] ${featured ? "text-[#c7dbe8]" : "text-muted-foreground"}`}>
                  <span className={`grid h-9 w-9 place-items-center rounded-full border ${featured ? "border-white/20 bg-black/20 text-[#97e5ec]" : "border-primary/20 bg-background/80 text-primary"}`}><Icon aria-hidden="true" className="h-4 w-4" /></span>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <ArrowUpRight aria-hidden="true" className={`h-5 w-5 ${featured ? "text-[#97e5ec]" : "text-primary"} transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none`} />
              </div>

              <div className="relative mt-auto">
                <h3 className="text-2xl font-semibold leading-tight tracking-[-0.035em] sm:text-3xl">
                  {card.title}
                </h3>
                <p className={`mt-3 max-w-md text-sm leading-relaxed sm:text-base ${featured ? "text-[#d5e2ec]" : "text-muted-foreground"}`}>
                  {card.desc}
                </p>
                <span className={`mt-6 inline-flex items-center gap-2 text-sm font-semibold ${featured ? "text-[#97e5ec]" : "text-foreground"}`}>
                  {card.cta}
                  <span aria-hidden="true" className="h-px w-5 origin-left bg-current transition-transform duration-300 group-hover:scale-x-150 group-focus-visible:scale-x-150 motion-reduce:transform-none motion-reduce:transition-none" />
                </span>
              </div>
            </MotionLink>
          );
        })}
      </div>
    </section>
  );
}
