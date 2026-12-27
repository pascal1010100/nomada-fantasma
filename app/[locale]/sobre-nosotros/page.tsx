import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, ChevronDown,
  Compass, CreditCard, Handshake, LockKeyhole, MapPin, MessageCircle,
  Route, Send, ShieldCheck, Users,
} from "lucide-react";
import { CONTACT_INFO } from "@/app/lib/constants";
import { getRecurrenteQuote, RECURRENTE_CARD_FEE_PERCENT } from "@/app/lib/recurrente-payment";

const journey = [
  { key: "explore", icon: Compass, href: "rutas-magicas" },
  { key: "request", icon: Send, href: "shuttles" },
  { key: "coordinate", icon: Handshake },
  { key: "pay", icon: CreditCard },
  { key: "travel", icon: CheckCircle2 },
] as const;

const questions = ["availability", "payments", "pickup", "luggage", "changes"] as const;

const primaryButton = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#32d6e9] px-6 py-3 text-center text-sm font-semibold text-[#07151c] transition-colors hover:bg-[#8cecf4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
const secondaryButton = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-center text-sm font-semibold text-foreground transition-colors hover:border-primary/60 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "About" });
  const quote = getRecurrenteQuote(250);
  const feeValues = { percent: RECURRENTE_CARD_FEE_PERCENT };
  const money = (amount: number) => new Intl.NumberFormat(locale === "es" ? "es-GT" : "en-US", {
    style: "currency", currency: "GTQ", currencyDisplay: "narrowSymbol",
  }).format(amount);

  return (
    <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-14 sm:px-6 lg:px-8 lg:pb-24">
      {/* A concise, photographic introduction. Content is visible without JavaScript or scroll effects. */}
      <section aria-labelledby="nf-how-title" className="relative isolate overflow-hidden rounded-[28px] border border-white/10 bg-[#07151c] text-white">
        <Image src="/images/rutas/atitlan.jpg" alt="" priority fill sizes="100vw" className="object-cover object-[62%_center]" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#07151c] via-[#07151c]/90 to-[#07151c]/10 lg:bg-gradient-to-r lg:from-[#07151c] lg:via-[#07151c]/90 lg:to-[#07151c]/5" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#07151c]/45 via-transparent to-transparent" />
        <div className="relative flex min-h-[480px] flex-col justify-end gap-8 px-6 pb-8 pt-36 sm:min-h-[540px] sm:px-10 sm:pb-12 lg:min-h-[570px] lg:flex-row lg:items-end lg:justify-between lg:px-16 lg:py-16">
          <div className="min-w-0 max-w-[650px] lg:my-auto lg:w-[61%]">
            <h1 id="nf-how-title" className="max-w-[16ch] text-[clamp(2.6rem,6vw,5.65rem)] font-semibold leading-[1.02] tracking-[-.055em] text-white">
              {t("hero.title")}
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-200 sm:text-lg">{t("hero.description")}</p>
            <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap">
              <a href="#como-reservar" className={primaryButton}>{t("hero.steps")}<ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" /></a>
              <Link href={`/${locale}/shuttles`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/35 bg-black/20 px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                {t("hero.shuttles")}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
            </div>
            <div className="mt-6 flex max-w-lg items-start gap-2.5 text-sm leading-relaxed text-slate-200">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#7ce6e7]" />
              {t("hero.note")}
            </div>
          </div>
          <p className="flex shrink-0 items-center gap-2 text-xs font-medium text-slate-100 sm:text-sm lg:self-end">
            <MapPin aria-hidden="true" className="h-4 w-4 text-[#7ce6e7]" />{t("hero.location")}
          </p>
        </div>
      </section>

      <section id="como-reservar" aria-labelledby="nf-how-process-title" className="scroll-mt-28 py-12 sm:py-16 lg:py-20">
        <div className="mb-7 grid grid-cols-1 gap-3 sm:mb-9 lg:grid-cols-[1fr_0.65fr] lg:items-end lg:gap-12">
          <h2 id="nf-how-process-title" className="max-w-2xl text-3xl font-semibold leading-[1.06] tracking-[-.045em] sm:text-5xl">{t("process.title")}</h2>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">{t("process.description")}</p>
        </div>
        <ol className="grid grid-cols-1 overflow-hidden rounded-[24px] border border-border bg-card/65 md:grid-cols-2 xl:grid-cols-5">
          {journey.map((step, index) => (
            <li key={step.key} data-booking-step={step.key} className="relative flex min-w-0 gap-4 border-b border-border p-5 last:border-b-0 sm:p-6 md:[&:nth-child(odd)]:border-r md:last:col-span-2 md:last:border-r-0 xl:flex-col xl:gap-4 xl:border-b-0 xl:border-r xl:last:col-span-1 xl:last:border-r-0">
              <div className="flex w-12 shrink-0 flex-col items-center gap-2 xl:w-auto xl:flex-row xl:justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                  <step.icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <span aria-hidden="true" className="text-xs font-medium tabular-nums text-muted-foreground">0{index + 1}</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="text-lg font-semibold leading-snug tracking-tight">{t(`process.steps.${step.key}.title`)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`process.steps.${step.key}.desc`)}</p>
                {"href" in step && (
                  <Link href={`/${locale}/${step.href}`} className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-2 text-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    {t(`process.steps.${step.key}.link`)}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="nf-how-review-title" className="overflow-hidden rounded-[28px] border border-border bg-card">
        <div className="grid grid-cols-1 gap-8 p-5 sm:p-9 lg:grid-cols-[.95fr_1.05fr] lg:items-center lg:gap-14 lg:p-12">
          <div className="min-w-0">
            <h2 id="nf-how-review-title" className="max-w-lg text-3xl font-semibold leading-[1.08] tracking-[-.045em] sm:text-5xl">{t("review.title")}</h2>
            <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">{t("review.description")}</p>
            <ul className="mt-6 divide-y divide-border border-y border-border">
              {[
                { icon: Route, title: "detailTitle", desc: "detailDesc" },
                { icon: CreditCard, title: "paymentTitle", desc: "paymentDesc" },
                { icon: LockKeyhole, title: "securityTitle", desc: "securityDesc" },
              ].map((item) => (
                <li key={item.title} className="flex gap-3 py-4">
                  <item.icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <h3 className="font-semibold">{t(`review.${item.title}`)}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`review.${item.desc}`, feeValues)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {quote && (
            <figure data-payment-example className="relative min-w-0 overflow-hidden rounded-[22px] border border-slate-700/80 bg-[#0b1422] p-3 text-slate-100 shadow-2xl shadow-black/15 sm:p-5">
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 via-transparent to-transparent" aria-hidden="true" />
              <div className="relative">
                <figcaption className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium text-cyan-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" aria-hidden="true" />{t("review.demo.label")}
                </figcaption>
                <div className="overflow-hidden rounded-[16px] border border-white/10 bg-[#111e2c]">
                  <div className="relative isolate overflow-hidden bg-[#111e2c] px-4 py-5 sm:px-6">
                    <Image src="/images/rutas/antigua.jpg" alt="" fill sizes="(min-width:1024px) 40vw, 90vw" className="object-cover opacity-45" />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#0b1422] to-[#0b1422]/25" />
                    <div className="relative">
                      <span className="inline-flex rounded-full border border-amber-200/25 bg-[#251f19] px-2.5 py-1 text-xs text-amber-200">{t("review.demo.status")}</span>
                      <h3 className="mt-3 text-xl font-semibold tracking-tight text-white sm:text-2xl">{t("review.demo.title")}</h3>
                      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-white">
                        <span>{t("review.demo.origin")}</span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-300" />
                        <span>{t("review.demo.destination")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="px-4 pb-4 pt-2 sm:px-6 sm:pb-6">
                    <dl className="divide-y divide-white/10 text-sm">
                      {[
                        { icon: CalendarDays, field: "date" },
                        { icon: MapPin, field: "pickup" },
                        { icon: Users, field: "passengers" },
                      ].map(({ icon: Icon, field }) => (
                        <div key={field} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
                          <dt className="flex items-center gap-2 text-slate-300"><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-300" />{t(`review.demo.${field}`)}</dt>
                          <dd className="font-medium text-white">{t(`review.demo.${field}Value`)}</dd>
                        </div>
                      ))}
                    </dl>
                    <dl className="mt-2 space-y-2 rounded-xl border border-white/10 bg-[#0b1422]/70 p-3 text-sm sm:p-4">
                      <div className="flex flex-wrap justify-between gap-1.5"><dt className="text-slate-300">{t("review.demo.fare")}</dt><dd className="tabular-nums">{money(quote.base)}</dd></div>
                      <div className="flex flex-wrap justify-between gap-1.5"><dt className="text-slate-300">{t("review.demo.fee", feeValues)}</dt><dd className="tabular-nums">{money(quote.fee)}</dd></div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3"><dt className="font-semibold">{t("review.demo.total")}</dt><dd className="text-2xl font-semibold tabular-nums text-cyan-200">{money(quote.total)}</dd></div>
                    </dl>
                    <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-3 py-3 text-center text-sm text-cyan-100">
                      <LockKeyhole aria-hidden="true" className="h-4 w-4 shrink-0" />{t("review.demo.checkout")}
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-400">{t("review.demo.note")}</p>
              </div>
            </figure>
          )}
        </div>
      </section>

      <section aria-labelledby="nf-how-local-title" className="grid grid-cols-1 gap-7 py-12 sm:py-16 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-12 lg:py-20">
        <div className="relative aspect-[16/10] w-full min-w-0 overflow-hidden rounded-[24px] border border-border bg-card sm:aspect-[16/9]">
          <Image src="/images/rutas/santa-cruz.jpg" alt="" fill sizes="(min-width:1024px) 46vw, 100vw" className="object-cover" />
        </div>
        <div className="min-w-0 lg:pr-8">
          <h2 id="nf-how-local-title" className="max-w-xl text-3xl font-semibold leading-[1.1] tracking-[-.045em] sm:text-5xl">{t("local.title")}</h2>
          <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">{t("local.description")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/${locale}/contacto`} className={secondaryButton}><MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />{t("local.contact")}</Link>
            <Link href={`/${locale}/mapa`} className="inline-flex min-h-12 items-center gap-2 px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t("local.map")}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" /></Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="nf-how-faq-title" className="grid grid-cols-1 gap-6 border-t border-border py-10 sm:py-14 lg:grid-cols-[.65fr_1.35fr] lg:gap-12">
        <h2 id="nf-how-faq-title" className="text-3xl font-semibold tracking-[-.04em] sm:text-4xl">{t("faq.title")}</h2>
        <div className="divide-y divide-border border-y border-border">
          {questions.map((key) => (
            <details key={key} className="group">
              <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold leading-snug focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                {t(`faq.items.${key}.q`)}
                <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <p className="max-w-2xl pb-5 pr-8 text-sm leading-relaxed text-muted-foreground sm:text-base">{t(`faq.items.${key}.a`, feeValues)}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="nf-how-cta-title" className="relative mt-4 overflow-hidden rounded-[26px] border border-border bg-card px-6 py-9 sm:px-10 sm:py-12 lg:px-14">
        <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-30" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 id="nf-how-cta-title" className="text-3xl font-semibold tracking-[-.04em] sm:text-4xl">{t("cta.title")}</h2>
            <p className="mt-3 max-w-lg text-muted-foreground">{t("cta.description")}</p>
          </div>
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap lg:justify-end">
            <Link href={`/${locale}/shuttles`} className={primaryButton}>{t("cta.shuttles")}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" /></Link>
            <Link href={`/${locale}/rutas-magicas`} className={secondaryButton}>{t("cta.routes")}</Link>
            <a href={CONTACT_INFO.whatsappLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary/30 bg-card px-5 py-3 text-center text-sm font-semibold text-primary hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              <MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{t("cta.contact")}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
