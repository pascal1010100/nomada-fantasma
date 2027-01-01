import { tourGuideFacts } from '@/app/lib/ghost-public-facts';
import { GhostGuidePageRegistration } from '@/app/components/GhostGuideContext';
import { notFound } from 'next/navigation';
import { getTourBySlugFromDB } from '@/app/lib/supabase/tours';
import { Clock, Users, MapPin, ArrowLeft, ArrowDown, CheckCircle2, XCircle, Mountain, Compass, Backpack, Sparkles } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import ReservationFormWrapper from '@/app/[locale]/rutas-magicas/components/ReservationFormWrapper';
import type { BookingOptionConfig as BookingOption } from '@/app/lib/tour-booking-options';
import type { Database } from '@/types/database.types';
import type { Metadata } from 'next';
import { localizedMetadata } from '@/app/lib/seo';
import { getTranslations } from 'next-intl/server';
import { findLocalExperience, experienceLocale } from '@/app/lib/local-experiences';
import { getTourCoverImage } from '@/app/lib/tours';

type Tour = Database['public']['Tables']['tours']['Row'];
type ItineraryItem = { time: string; title: string; description: string };
type FaqItem = { question: string; answer: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pueblo: string; tour: string; locale: string }>;
}): Promise<Metadata> {
  const { pueblo, tour: tourSlug, locale } = await params;
  const tour = (await getTourBySlugFromDB(tourSlug, pueblo)) as Tour | null;

  if (!tour) {
    return {
      title: 'Nómada Fantasma',
    };
  }

  const title = locale === 'en' ? (tour.title_en ?? tour.title) : tour.title;
  const description =
    locale === 'en'
      ? (tour.description_en ?? tour.description ?? '')
      : (tour.description ?? tour.description_en ?? '');
  const image = getTourCoverImage(tour);
  const route = `/rutas-magicas/lago-atitlan/${pueblo}/tours/${tourSlug}`;
  return localizedMetadata(locale, route, `${title} | Nómada Fantasma`, description, {
    title, image, imageAlt: title,
  });
}

export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ pueblo: string; tour: string; locale: string }>;
}) {
  const { pueblo, tour: tourSlug, locale } = await params;
  const t = await getTranslations({ locale, namespace: 'TourDetail' });
  const tTours = await getTranslations({ locale, namespace: 'Data.tours' });
  if (!tourSlug || tourSlug === 'undefined') {
    notFound();
  }

  const tour = (await getTourBySlugFromDB(tourSlug, pueblo)) as Tour | null;

  if (!tour) {
    notFound();
  }

  const local = findLocalExperience(tour.slug, pueblo);
  const language = experienceLocale(locale);
  const copy = local?.copy[language];
  const coverImage = getTourCoverImage(tour);
  const description = tour.description ?? '';
  const fullDescription = tour.full_description ?? tour.description ?? '';
  const durationHours = tour.duration_hours ?? 0;
  const minGuests = tour.min_guests ?? 1;
  const maxGuests = tour.max_guests ?? minGuests;
  const meetingPoint = (tour as { meeting_point?: string | null }).meeting_point ?? '';
  const pickupTime = (tour as { pickup_time?: string | null }).pickup_time ?? '';
  const included = (tour.included ?? []) as string[];
  const notIncluded = (tour.not_included ?? []) as string[];
  const itinerary = ((tour as { itinerary?: ItineraryItem[] | null }).itinerary ?? []) as ItineraryItem[];
  const faqs = ((tour as { faqs?: FaqItem[] | null }).faqs ?? []) as FaqItem[];
  const whatToBring = ((tour as { what_to_bring?: string[] | null }).what_to_bring ?? []) as string[];
  const availableDays = (tour as { available_days?: string[] | null }).available_days ?? undefined;
  const startTimes = (tour as { start_times?: string[] | null }).start_times ?? undefined;
  const safeAvailableDays = (availableDays ?? []).map(String);
  const safeStartTimes = (startTimes ?? []).map(String);
  const townName = pueblo.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  const tourKeyRaw = tour.slug ?? tourSlug;
  const tourKey = tourKeyRaw.toLowerCase();
  const localizedTitle = copy?.title ?? (tTours.has(`${tourKey}.title`) ? tTours(`${tourKey}.title`) : tour.title);
  const localizedSummary = copy?.summary ?? (tTours.has(`${tourKey}.summary`) ? tTours(`${tourKey}.summary`) : description);
  const localizedDescription = copy ? copy.summary + ' ' + copy.check : (tTours.has(`${tourKey}.description`) ? tTours(`${tourKey}.description`) : fullDescription);
  const localizedMeetingPoint = local?.meeting[language] ?? (tTours.has(`${tourKey}.meetingPoint`) ? tTours(`${tourKey}.meetingPoint`) : meetingPoint);
  const localizedDurationLabel = local?.duration[language] ?? (tTours.has(`${tourKey}.durationLabel`)
    ? tTours(`${tourKey}.durationLabel`)
    : durationHours > 0 ? t('durationHours', { hours: durationHours }) : tTours.has(`${tourKey}.duration`) ? tTours(`${tourKey}.duration`) : (locale === 'es' ? 'Por confirmar' : 'To be confirmed'));
  const localizedGroupLabel = local ? (locale === 'es' ? 'Grupo sujeto a disponibilidad' : 'Group subject to availability') : tTours.has(`${tourKey}.groupLabel`)
    ? tTours(`${tourKey}.groupLabel`)
    : t('groupRange', { min: minGuests, max: maxGuests });
  const readRaw = <T,>(key: string, fallback: T) => {
    if (!tTours.has(key)) {
      return fallback;
    }

    try {
      return tTours.raw(key) as T;
    } catch {
      return fallback;
    }
  };
  const localizedIncluded = copy ? [] : readRaw<string[]>(`${tourKey}.includes`, included);
  const localizedHighlights = copy?.highlights ?? readRaw<string[]>(`${tourKey}.highlights`, []);
  const isEs = locale === 'es';
  const difficulty = tourKey === 'amanecer-indian-nose-rostro-maya'
    ? (isEs ? 'Fácil a moderada' : 'Easy to moderate')
    : local ? null : (tTours.has(`${tourKey}.difficulty`) ? tTours(`${tourKey}.difficulty`) : tour.difficulty);
  const priceGuide = local ? null : (typeof tour.price_min === 'number' && Number.isFinite(tour.price_min) && tour.price_min > 0 ? tour.price_min : null);
  const indicativeItinerary = tourKey === 'cabalgata-panoramica-san-pedro' || tourKey === 'amanecer-indian-nose-rostro-maya';
  const tr = (es: string, en: string) => isEs ? es : en;
  const localizedNotIncluded = readRaw<string[]>(`${tourKey}.notIncludes`, notIncluded);
  const localizedItinerary = readRaw<ItineraryItem[]>(`${tourKey}.itinerary`, itinerary);
  const localizedWhatToBring = readRaw<string[]>(`${tourKey}.whatToBring`, whatToBring);
  const localizedFaqs = readRaw<FaqItem[]>(`${tourKey}.faqs`, faqs).map((faq,index) => tourKey === 'amanecer-indian-nose-rostro-maya' && index === 0
    ? { ...faq, answer: tr('Consulta antes de reservar si viajas con niños. La caminata empieza de madrugada y la idoneidad depende del grupo y las condiciones del sendero.', 'Check before booking if travelling with children. The hike starts before dawn and suitability depends on your group and trail conditions.') }
    : faq);
  const bookingOptions = readRaw<BookingOption[]>(`${tourKey}.bookingOptions`, []);


  return (
    <div className="min-h-screen bg-background text-foreground">
      <GhostGuidePageRegistration data={{kind:"tour",pathname:`/${locale}/rutas-magicas/lago-atitlan/${pueblo}/tours/${tourSlug}`,name:localizedTitle,duration:localizedDurationLabel,facts:tourGuideFacts({included:copy?.highlights ?? localizedIncluded,whatToBring:localizedWhatToBring,meeting:localizedMeetingPoint,duration:localizedDurationLabel})}}/>
      <section aria-labelledby="nf-tour-title" className="relative isolate flex min-h-[400px] overflow-hidden bg-[#101923] text-white sm:min-h-[610px]">
        <Image src={coverImage} alt="" fill priority sizes="100vw" className="object-cover object-center" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08131f] via-[#08131f]/25 to-[#08131f]/40" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#08131f]/65 via-transparent to-transparent" />
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
          <div className="nf-page-safe-loose">
            <Link href={`/${locale}/rutas-magicas/lago-atitlan/${pueblo}`} className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-black/25 px-4 text-sm font-medium text-white backdrop-blur-sm hover:border-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
              {t('backToTown', { town: townName })}
            </Link>
          </div>
          <div className="mt-auto max-w-4xl pb-10 pt-10 sm:pb-16 sm:pt-20">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/30 px-3.5 py-2 text-xs font-medium text-white">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-[#97e5ec]" />{townName}
            </div>
            <h1 id="nf-tour-title" className="text-[clamp(2.25rem,6vw,5.5rem)] font-semibold leading-[1.06] tracking-[-0.05em]">{localizedTitle}</h1>
            <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-white/90 sm:text-xl">{localizedSummary}</p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <div className="min-w-0 rounded-xl border border-white/20 bg-[#08131f]/55 px-4 py-2.5 backdrop-blur-sm">
                <p className="text-xs font-medium text-white/75">{priceGuide === null ? tr('Precio', 'Price') : tr('Precio de referencia desde', 'Reference price from')}</p>
                <p className="text-lg font-semibold tabular-nums">{priceGuide === null ? tr('Por confirmar', 'To be confirmed') : `Q${priceGuide.toLocaleString(locale)}`}</p>
              </div>
              <a href="#tour-reservation" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-6 text-sm font-semibold text-[#080f13] hover:bg-[#b4eef0] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              {locale === 'es' ? 'Consultar disponibilidad' : 'Request availability'}<ArrowDown aria-hidden="true" className="h-4 w-4" />
              </a>
            </div>
            {local?.illustrative && <p className="mt-3 text-xs text-white/80">{tr("Imagen ilustrativa del destino", "Illustrative destination image")}</p>}
            <p className="mt-3 text-xs text-white/85">{tr('Primero verificamos disponibilidad. Sin pago al enviar la solicitud.', 'We check availability first. No payment when you send a request.')}</p>
          </div>
        </div>
      </section>

      {/* Contenido principal */}
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <section aria-label={tr("Datos de la experiencia", "Experience facts")} className="relative mb-6 rounded-[24px] border border-border/80 bg-card p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <div className="flex items-start rounded-xl border border-border/70 bg-background/40 p-4">
              <Clock className="mr-3 mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t('durationLabel')}</p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-foreground">{localizedDurationLabel}</p>
              </div>
            </div>
            <div className="flex items-start rounded-xl border border-border/70 bg-background/40 p-4">
              <Users className="mr-3 mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t('groupSizeLabel')}</p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-foreground">{localizedGroupLabel}</p>
              </div>
            </div>
            <div className="flex items-start rounded-xl border border-border/70 bg-background/40 p-4 sm:col-span-2 lg:col-span-1">
              <MapPin className="mr-3 mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t('meetingPointLabel')}</p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-foreground">{localizedMeetingPoint || (locale === 'es' ? 'Por confirmar' : 'To be confirmed')}</p>
              </div>
            </div>
            {difficulty && <div className="flex items-start rounded-xl border border-border/70 bg-background/40 p-4">
              <Mountain aria-hidden="true" className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div><p className="text-xs font-medium text-muted-foreground">{tr('Dificultad', 'Difficulty')}</p><p className="mt-1 text-sm font-medium text-foreground">{difficulty || tr('Por confirmar','To be confirmed')}</p></div>
            </div>}
          </div>
        </section>
        <nav aria-label={tr('En esta experiencia','In this experience')} className="mb-6 flex flex-wrap gap-2 border-b border-border/70 pb-4">
          {[
            ['tour-overview', tr('Experiencia','Experience')],
            ...(localizedItinerary.length ? [['tour-itinerary',t('itineraryTitle')]] : []),
            ['tour-inclusions', copy ? tr('Qué esperar','What to expect') : t('includesTitle')],
            ...(localizedWhatToBring.length ? [['tour-preparation',t('whatToBringTitle')]] : []),
            ...(localizedFaqs.length ? [['tour-faq',t('faqTitle')]] : []),
            ['tour-reservation',tr('Disponibilidad','Availability')],
          ].map(([id,label]) => <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium hover:border-primary/60 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{label}</a>)}
        </nav>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-8">
          {/* Columna derecha */}
          <div className="min-w-0 space-y-6 lg:col-start-3 lg:row-start-1 lg:self-start">
            {/* Tarjeta de reserva */}
            <div id="tour-reservation" className="nf-scroll-mt-nav rounded-[24px] border border-primary/35 bg-card p-5 shadow-[0_12px_45px_-30px_hsl(var(--primary)/0.4)] sm:p-6"><h2 className="mb-3 text-xl font-semibold tracking-tight">{tr("Planea tu aventura","Plan your adventure")}</h2>
              <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{locale === "es" ? "Envía tu solicitud sin pago. Confirmaremos disponibilidad, precio final y condiciones antes de reservar tu lugar. El pago se realiza después mediante Recurrente." : "Send your request without payment. We will confirm availability, the final price and terms before securing your spot. Payment is made afterwards through Recurrente."}</p>
              <ReservationFormWrapper
                tourId={tour.id}
                catalogSlug={local?.slug}
                quoteRequired={Boolean(local)}
                tourName={localizedTitle}
                price={local ? 0 : (tour.price_min ?? 0)}
                minCapacity={minGuests}
                maxCapacity={maxGuests ?? 10}
                availableDays={safeAvailableDays}
                startTimes={safeStartTimes}
                pickupTime={pickupTime}
                bookingOptions={bookingOptions}
              />
            </div>


          </div>
          {/* Columna izquierda */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:col-span-2 space-y-5 sm:space-y-8">
            {/* Descripción */}
            <section id="tour-overview" className="nf-scroll-mt-nav rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
              <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><Compass aria-hidden="true" className="h-4 w-4"/>{tr('Explora más allá','Explore beyond')}</div>
              <h2 className="text-[clamp(1.5rem,2.8vw,2rem)] font-semibold tracking-[-0.035em] text-foreground mb-4">{t('descriptionTitle')}</h2>
              <div className="max-w-[65ch] leading-[1.8]">
                <p className="text-muted-foreground">{localizedDescription}</p>
              </div>
            </section>

            {!local && localizedHighlights.length > 0 && <section aria-label={tr('Momentos destacados','Highlights')} className="grid gap-3 sm:grid-cols-2">
              {localizedHighlights.map((item,index)=><div key={index} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-primary/[0.04] p-4"><Sparkles aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary"/><span className="text-sm leading-relaxed">{item}</span></div>)}
            </section>}

            {/* Itinerario */}
            {localizedItinerary.length > 0 && (
              <section id="tour-itinerary" className="nf-scroll-mt-nav rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
                <h2 className="text-[clamp(1.5rem,2.8vw,2rem)] font-semibold tracking-[-0.035em] text-foreground mb-3">{t('itineraryTitle')}</h2>
                {indicativeItinerary && <p className="mb-5 text-sm leading-relaxed text-muted-foreground">{tr('Secuencia orientativa. Confirmaremos el punto y horario exactos para la fecha y opción elegidas.', 'Illustrative sequence. We will confirm the exact meeting point and time for your chosen date and option.')}</p>}
                <div className="space-y-2">
                  {localizedItinerary.map((item, index) => (
                    <div key={index} className="flex">
                      <div className="flex flex-col items-center mr-4">
                        <div className="w-10 h-10 rounded-full border border-primary/20 bg-primary/5 flex items-center justify-center">
                          <span className="text-primary font-medium">{index + 1}</span>
                        </div>
                        {index < localizedItinerary.length - 1 && (
                          <div className="w-0.5 h-full bg-border my-2"></div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 pb-5">
                        <div className="flex items-center mb-1">
                          {!indicativeItinerary && <span className="text-sm font-medium tabular-nums text-primary">{item.time}</span>}
                        </div>
                        <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Lo que incluye */}
            <section id="tour-inclusions" className="nf-scroll-mt-nav rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
              <h2 className="text-[clamp(1.5rem,2.8vw,2rem)] font-semibold tracking-[-0.035em] text-foreground mb-6">{copy ? tr('Qué esperar y qué confirmar','What to expect and confirm') : t('includesTitle')}</h2>
              {copy && <div className="space-y-3">{localizedHighlights.map((item,index)=><div key={index} className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/40 p-3"><Compass aria-hidden="true" className="mt-0.5 w-5 h-5 shrink-0 text-primary"/><span className="text-sm leading-relaxed">{item}</span></div>)}<p className="text-sm leading-relaxed text-muted-foreground">{copy.check}</p></div>}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {!copy && localizedIncluded.length === 0 && <p className="text-sm text-muted-foreground">{locale === "es" ? "Te confirmaremos los detalles antes de pagar." : "We will confirm the details before payment."}</p>}
                {localizedIncluded.map((item, index) => (
                  <div key={`inc-${index}`} className="flex items-start">
                    <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-green-500 mt-0.5 mr-2 flex-shrink-0" />
                    <span className="text-muted-foreground">{item}</span>
                  </div>
                ))}
              </div>
              {localizedNotIncluded.length > 0 && <h3 className="mt-6 mb-3 border-t border-border/70 pt-5 text-sm font-semibold">{locale === "es" ? "No incluye" : "Not included"}</h3>}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {localizedNotIncluded.map((item, index) => (
                  <div key={`not-inc-${index}`} className="flex items-start">
                    <XCircle aria-hidden="true" className="w-5 h-5 text-red-500 mt-0.5 mr-2 flex-shrink-0" />
                    <span className="text-muted-foreground">{item}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Qué llevar */}
            {localizedWhatToBring.length > 0 && (
              <section id="tour-preparation" className="nf-scroll-mt-nav rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
                <h2 className="flex items-center gap-2 font-semibold text-foreground mb-3"><Backpack aria-hidden="true" className="h-5 w-5 text-primary"/>{t('whatToBringTitle')}</h2>
                <ul className="space-y-2">
                  {localizedWhatToBring.map((item, index) => (
                    <li key={index} className="flex items-start">
                      <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 mr-2 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Preguntas frecuentes */}
            {localizedFaqs.length > 0 && (
              <section id="tour-faq" className="nf-scroll-mt-nav rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
                <h2 className="text-[clamp(1.5rem,2.8vw,2rem)] font-semibold tracking-[-0.035em] text-foreground mb-6">{t('faqTitle')}</h2>
                <div className="space-y-4">
                  {localizedFaqs.map((faq, index) => (
                    <details key={index} className="rounded-xl border border-border/70 bg-background/30 p-4">
                      <summary className="min-h-11 cursor-pointer font-semibold leading-relaxed text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{faq.question}</summary>
                      <p className="text-sm leading-relaxed text-muted-foreground mt-2">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
