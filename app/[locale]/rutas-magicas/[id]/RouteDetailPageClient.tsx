'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Compass, Map, MapPin, Mountain, Users, Wifi, Zap, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import type { Route } from '../lib/types';
import RouteCard from '../components/RouteCard';
import RouteActionButtons from '../components/RouteActionButtons';
import BookingModal from '../components/BookingModal';
import PartnerCollection from '../components/PartnerCollection';
import { selectPartnerExperiences } from '@/app/lib/partner-experiences';
import IndependentGuidesSection from '../components/IndependentGuidesSection';

type RouteDetailPageClientProps = {
  route: Route;
  isAtitlanPage: boolean;
  pueblos: Route[];
  guides: Array<{
    id: string;
    name: string;
    photo: string;
    rating: number;
    reviews: number;
    contact: string;
    languages: string[];
    tours: string[];
    townName?: string;
    bio: string;
  }>;
  relatedRoutes: Route[];
  mapHref: string;
};

export default function RouteDetailPageClient({
  route,
  isAtitlanPage,
  pueblos,
  guides,
  relatedRoutes,
  mapHref,
}: RouteDetailPageClientProps) {
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const tData = useTranslations('Data.routes');
  const tRoute = useTranslations('RouteDetail');
  const tRoutes = useTranslations('Routes');
  const tLake = useTranslations('LakeInfo');
  const tTown = useTranslations('Town');
  const locale = useLocale();
  const hasTowns = isAtitlanPage && pueblos.length > 0;

  const i18nSlug = isAtitlanPage ? 'lago-atitlan' : route.slug;
  const localizedTitle = tData.has(`${i18nSlug}.title`) ? tData(`${i18nSlug}.title`) : route.title;
  const localizedSummary = tData.has(`${i18nSlug}.summary`) ? tData(`${i18nSlug}.summary`) : route.summary;
  const localizedFull = tData.has(`${i18nSlug}.fullDescription`) ? tData(`${i18nSlug}.fullDescription`) : route.fullDescription;
  const localizedHighlights = tData.has(`${i18nSlug}.highlights`)
    ? ((() => {
        const rawHighlights = tData.raw(`${i18nSlug}.highlights`);
        return Array.isArray(rawHighlights) ? (rawHighlights as string[]) : route.highlights;
      })())
    : route.highlights;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <section aria-labelledby="nf-route-detail-title" className="relative isolate flex min-h-[540px] overflow-hidden bg-[#101923] text-white sm:min-h-[620px]">
        {isAtitlanPage ? (
          <Image src={route.coverImage} alt="" fill priority sizes="100vw" className="object-cover object-center" />
        ) : (
          <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${route.coverImage})` }} />
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08131f] via-[#08131f]/25 to-[#08131f]/65" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#08131f]/70 via-transparent to-transparent" />
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
          <div className="nf-page-safe-loose">
            <Link href={`/${locale}/rutas-magicas`} className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-black/25 px-4 text-sm font-medium text-white backdrop-blur-sm hover:border-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <ArrowLeft aria-hidden="true" className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
              {tRoute('backToRoutes')}
            </Link>
          </div>
          <div className="mt-auto max-w-4xl pb-12 pt-20 sm:pb-16">
            <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-black/30 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.18em] text-white sm:text-xs">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#97e5ec]" />
              {tRoute('badge')}
            </div>
            <h1 id="nf-route-detail-title" className="text-[clamp(2.75rem,7.8vw,7rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-white">{localizedTitle}</h1>
            <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-white/90 sm:text-xl">{localizedSummary}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/90">
              <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 text-[#97e5ec]" />{isAtitlanPage ? 'Guatemala' : tRoutes(`regions.${route.region}`)}</span>
              {isAtitlanPage ? (
                <span className="inline-flex items-center gap-2"><Mountain aria-hidden="true" className="h-4 w-4 text-[#97e5ec]" />{tLake('elevationValue')}</span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-2"><Calendar aria-hidden="true" className="h-4 w-4 text-[#97e5ec]" />{tRoute('durationDescription', { days: route.durationDays })}</span>
                  <span className="inline-flex items-center gap-2"><Users aria-hidden="true" className="h-4 w-4 text-[#97e5ec]" />{tRoute('groupDescription', { min: route.groupSize.min, max: route.groupSize.max })}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="relative flex flex-col items-start justify-between gap-5 overflow-hidden rounded-[24px] border border-border/80 bg-card p-5 sm:p-6 xl:flex-row xl:items-center">


              <div className="relative z-10">
                <h3 className="text-lg font-semibold tracking-tight text-foreground">{tRoute('readyTitle')}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{isAtitlanPage ? (locale === 'es' ? 'Descubre el lago, sus pueblos y sus experiencias.' : 'Discover the lake, its towns and experiences.') : tRoute('readySubtitle')}</p>
              </div>

              <div className="flex flex-wrap gap-3 relative z-10 w-full sm:w-auto">
                <Link
                  href={mapHref}
                  className="group inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-border bg-background/70 px-5 text-sm font-semibold text-foreground hover:border-primary/50 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:flex-none"
                >
                  <Map aria-hidden="true" className="h-4 w-4 text-primary" />
                  <span>{tRoute('map')}</span>
                </Link>
                {!isAtitlanPage ? (
                  <button
                    onClick={() => setIsBookingModalOpen(true)}
                    className="btn-cta shimmer group flex-1 sm:flex-none rounded-full px-8 py-3 text-sm font-semibold transition-all duration-300 hover:scale-[1.02]"
                  >
                    <span>{tRoute('reserveNow')}</span>
                    <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-0.5" />
                  </button>
                ) : hasTowns ? (
                  <Link href="#pueblos-section" className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-6 text-sm font-semibold text-[#080f13] hover:bg-[#b4eef0] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:flex-none">
                    {tRoute('exploreTowns')}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                ) : null
                }
              </div>
            </div>

            <div className="overflow-hidden rounded-[24px] border border-border/80 bg-card">
              <div className="p-5 sm:p-8 lg:p-10">
                <h2 className="mb-5 text-[clamp(1.6rem,3vw,2.4rem)] font-semibold leading-tight tracking-[-0.04em] text-foreground">{tRoute('descriptionTitle')}</h2>
                <div className="max-w-[65ch] space-y-4 text-base leading-[1.8] text-muted-foreground">
                  {!isAtitlanPage && <p>{localizedSummary}</p>}
                  <p>{localizedFull}</p>
                </div>

                <div className="mt-8 border-t border-border/70 pt-7">
                  <h3 className="mb-4 text-xl font-semibold tracking-tight text-foreground">{tRoute('highlightsTitle')}</h3>
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {localizedHighlights.map((highlight, index) => (
                      <li key={index} className="flex items-start gap-3 rounded-xl border border-border/60 bg-background/40 p-3.5">
                        <Compass aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span className="text-sm leading-relaxed text-foreground/85">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="h-fit lg:sticky lg:nf-sticky-below-nav">
            <div className="overflow-hidden rounded-[24px] border border-border/80 bg-card">
              <div className="p-6">
                {isAtitlanPage ? (
                  <>
                    <h2 className="mb-5 text-xl font-semibold tracking-tight text-foreground">{tLake('title')}</h2>
                    <dl className="divide-y divide-border/70">
                      {[
                        { icon: MapPin, label: 'locationLabel', value: 'locationValue' },
                        { icon: Mountain, label: 'depthLabel', value: 'depthValue' },
                        { icon: Zap, label: 'elevationLabel', value: 'elevationValue' },
                        { icon: Calendar, label: 'bestSeasonLabel', value: 'bestSeasonValue' },
                        { icon: Wifi, label: 'connectivityLabel', value: 'connectivityValue' },
                      ].map(({ icon: Icon, label, value }) => (
                        <div key={label} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 py-3.5 first:pt-0 last:pb-0">
                          <Icon aria-hidden="true" className="row-span-2 mt-0.5 h-4 w-4 text-primary" />
                          <dt className="text-xs font-medium text-muted-foreground">{tLake(label)}</dt>
                          <dd className="mt-1 text-sm leading-relaxed text-foreground">{tLake(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <>
                    <div className="flex items-baseline mb-4">
                      <span className="text-3xl font-bold text-gray-900 dark:text-white">Q{route.price.toLocaleString()}</span>
                      <span className="ml-2 text-gray-500 dark:text-gray-400">{tRoute('perPerson')}</span>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
                        <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                        <span>{tRoute('durationLabel')}: {tRoute('durationDescription', { days: route.durationDays })}</span>
                      </div>

                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
                        <Users className="w-4 h-4 mr-2 text-gray-400" />
                        <span>{tRoute('groupSizeLabel')}: {tRoute('groupDescription', { min: route.groupSize.min, max: route.groupSize.max })}</span>
                      </div>

                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
                        <Wifi className="w-4 h-4 mr-2 text-gray-400" />
                        <span>WiFi: {route.wifiRating}/5</span>
                      </div>
                    </div>
                  </>
                )}

                {isAtitlanPage ? (hasTowns && <Link href="#pueblos-section" className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-4 text-sm font-semibold text-foreground hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{tRoute('exploreTowns')}<ArrowRight aria-hidden="true" className="h-4 w-4 text-primary" /></Link>) : <RouteActionButtons isAtitlanPage={false} onBookingClick={() => setIsBookingModalOpen(true)} />}
              </div>
            </div>

            <div className="mt-5 rounded-[24px] border border-border/80 bg-card/70 p-5">
              <div className="flex items-start">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/20 bg-primary/5">
                  <MessageCircle aria-hidden="true" className="h-4 w-4 text-primary" />
                </div>
                <div className="ml-3">
                  <h4 className="text-sm font-semibold text-foreground">{tRoute('helpCardTitle')}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{locale === "es" ? "Escríbenos para resolver tus dudas sobre el viaje." : "Get in touch with questions about your trip."}</p>
                  <Link href={`/${locale}/contacto`} className="mt-2 inline-flex min-h-[44px] items-center text-sm font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    {tRoute('supportLink')}
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isAtitlanPage && pueblos.length > 0 && (
        <div id="pueblos-section" className="nf-scroll-mt-nav border-t border-border/70 bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <h2 className="mb-8 text-[clamp(1.8rem,3.5vw,3rem)] font-semibold tracking-[-0.045em] text-foreground">{tRoute('townsAroundLake')}</h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
              {pueblos.map((pueblo) => (
                <div key={pueblo.id} className="group">
                  <RouteCard route={pueblo} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isAtitlanPage && <div className="mx-auto max-w-[1440px] px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8"><PartnerCollection experiences={selectPartnerExperiences({ lakeOnly: true })} locale={locale} /></div>}

      {isAtitlanPage && guides.length > 0 && (
        <div className="bg-gray-50 py-16 dark:bg-gray-950/60">
          <div className="container mx-auto px-4">
            <IndependentGuidesSection
              title={tTown('guidesTitle')}
              subtitle={tTown('guidesSubtitle')}
              guides={guides}
            />
          </div>
        </div>
      )}

      {!isAtitlanPage && relatedRoutes.length > 0 && (
        <div className="bg-gray-50 dark:bg-gray-900/50 py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-8">{tRoute('othersTitle')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedRoutes.map((relatedRoute) => (
                <div key={relatedRoute.id} className="bg-white dark:bg-gray-800 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-shadow duration-300">
                  <div className="h-40 relative">
                    <div
                      className="absolute inset-0 bg-cover bg-center transition-transform duration-500 hover:scale-105"
                      style={{ backgroundImage: `url(${relatedRoute.coverImage})` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-gray-900/70 via-transparent to-transparent" />
                    </div>
                    <div className="absolute top-3 left-3">
                      <span className="px-2 py-1 bg-white/90 dark:bg-gray-900/80 backdrop-blur-sm text-gray-800 dark:text-gray-200 text-xs font-medium rounded-full">
                        {relatedRoute.region.charAt(0).toUpperCase() + relatedRoute.region.slice(1)}
                      </span>
                    </div>
                  </div>
                  <div className="p-5">
                    <h3 className="font-bold text-gray-900 dark:text-white mb-1">{relatedRoute.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2 mb-3">{relatedRoute.summary}</p>
                    <div className="flex justify-between items-center gap-4">
                      <span className="text-lg font-bold text-gray-900 dark:text-white">
                        Q{relatedRoute.price.toLocaleString()}
                      </span>
                      <Link
                        href={`/${locale}/rutas-magicas/${relatedRoute.slug}`}
                        className="text-sm font-medium text-electricBlue hover:text-cyberPurple dark:text-cyberPurple dark:hover:text-electricBlue transition-colors flex items-center"
                      >
                        {tRoute('viewDetails')}
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        guideId={route.id}
        guideName={route.title}
        guidePhone="50255555555"
        services={[
          {
            id: `legacy-route-${route.id}`,
            title: route.title,
            priceLabel: `Q${route.price.toLocaleString()}`,
          },
        ]}
      />
    </div>
  );
}
