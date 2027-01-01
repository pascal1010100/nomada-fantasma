'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { shuttleRouteSlug, localizeShuttlePlace } from '../utils/routeSlugs';
import { cardSurface, cardAction } from '@/app/components/ui/cardStyles';
import { Users, ArrowRight, Clock, CalendarClock, MapPin } from 'lucide-react';
import { ShuttleRoute } from '@/types/shuttle';
import { useLocale, useTranslations } from 'next-intl';
import { getDestinationImage, getDestinationPhoto } from '../utils/destinationImages';
import { localizeShuttleDescription, localizeShuttleSchedule } from '../utils/routeCopy';
import { parseSimpleSchedule } from '../utils/journeySchedule';
import { minimumShuttlePassengers } from '../utils/bookingPresentation';

interface ShuttleCardProps {
    shuttle: ShuttleRoute;
    onBook: (shuttle: ShuttleRoute) => void;
    showRouteLink?: boolean;
}

export default function ShuttleCard({ shuttle, onBook, showRouteLink = true }: ShuttleCardProps) {
    const t = useTranslations('Shuttles.card');
    const locale = useLocale();
    const [imageError, setImageError] = useState(false);
    const scheduleText = shuttle.schedule.join(' ').toLowerCase();
    const hasScale = (shuttle.description || '').toLowerCase().includes('escala') || scheduleText.includes('escala') || scheduleText.includes('cambio') || scheduleText.includes('stopover');
    const isDirect = /(?:^|[|\s])(?:directo|direct):/.test(scheduleText);
    const isOvernight = scheduleText.includes('pernocta') || scheduleText.includes('día siguiente') || scheduleText.includes('night') || scheduleText.includes('overnight') || scheduleText.includes('noche');
    const isLimitedDays = scheduleText.includes('jueves') || scheduleText.includes('domingos') || scheduleText.includes('thursday') || scheduleText.includes('sunday');
    const translateSchedule = (value: string) => localizeShuttleSchedule(value, locale);
    const translateDuration = (value: string) => {
        if (!locale.startsWith('en')) return value;
        return value
            .replace(/\bnoche\b/gi, 'night')
            .replace(/\bcon 4h en mercado\b/gi, 'with 4h at the market')
            .replace(/\bdía completo\b/gi, 'Full day')
            .replace(/\bhoras\b/gi, 'hours')
            .replace(/\baprox\./gi, 'approx.')
            .replace(/\bpernocta\b/gi, 'overnight');
    };
    // Usar imagen del destino específico
    const remote = (shuttle.image || '').trim();
    const isLocal = remote.startsWith('/');
    const photo = getDestinationPhoto(shuttle.destination);
    // The confirmed destination photo wins over legacy SVGs stored in the catalog.
    const candidate = photo?.src || (isLocal && remote ? remote : getDestinationImage(shuttle.destination));
    const destinationImage = imageError ? '/images/shuttles/default-shuttle.svg' : candidate;
    const isEnglish = locale.startsWith('en');
    const priceKnown = Number.isFinite(shuttle.price) && shuttle.price > 0;
    const flags = [
        isDirect && !hasScale ? (isEnglish ? 'Direct' : 'Directo') : hasScale && !isDirect ? (isEnglish ? 'Stopover' : 'Con escala') : null,
        isLimitedDays ? (isEnglish ? 'Limited days' : 'Días específicos') : null,
        isOvernight ? (isEnglish ? 'Overnight' : 'Pernocta') : null,
    ].filter(Boolean);

    // Pilot only: exact published overnight service on its detail page.
    // Any changed or ambiguous itinerary retains the ordinary card.
    const nightTimes = !showRouteLink && shuttle.id === 'san-pedro-lanquin-night' &&
        shuttle.description?.trim() === 'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.' &&
        shuttle.schedule.length === 1
        ? parseSimpleSchedule(shuttle.schedule[0])
        : null;
    const journey = nightTimes?.qualifier && nightTimes.departure > nightTimes.arrival ? nightTimes : null;
    const detail = !showRouteLink;
    const minimum = minimumShuttlePassengers(shuttle.id);

    return (
        <article data-shuttle-card data-shuttle-detail={detail ? 'true' : undefined} data-shuttle-journey={journey ? 'overnight' : undefined} className={`${cardSurface} nf-shuttle-card ${showRouteLink ? 'cursor-pointer' : ''} ${detail ? 'md:col-span-2 xl:col-span-3 lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]' : ''} transition-[border-color,box-shadow] motion-reduce:transition-none`}>
            <div className={`relative overflow-hidden bg-muted ${detail ? "aspect-[16/8] sm:aspect-[16/7] lg:aspect-auto lg:min-h-[340px]" : "aspect-[4/3] sm:aspect-[5/4]"}`}>
                <Image
                    src={destinationImage}
                    alt={photo && !imageError ? photo.alt[isEnglish ? 'en' : 'es'] : ''}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
                    onError={() => setImageError(true)}
                    sizes={detail ? "(min-width:1024px) 45vw, 100vw" : "(min-width:1280px) 33vw, (min-width:768px) 50vw, 100vw"}
                />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/40" />
                <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
                    <div className="flex min-w-0 flex-col items-start gap-1.5">
                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/25 bg-[#101923]/90 px-2.5 py-1.5 text-xs font-medium text-white">
                            <Users aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#97e5ec]" />
                            {shuttle.type === 'shared' ? t('sharedType') : t('privateType')}
                        </span>
                        {shuttle.id === 'san-pedro-lanquin-night' && <span className="rounded-full border border-[#9ee5ec]/70 bg-[#12313a]/95 px-2.5 py-1 text-xs font-semibold text-[#b7f6f7]">{isEnglish ? 'Featured' : 'Destacado'}</span>}
                    </div>
                    <div className="shrink-0 rounded-2xl border border-[#9ee5ec]/45 bg-[#08121b]/95 px-3 py-2.5 text-right text-white shadow-lg sm:px-4" data-shuttle-price>
                        {priceKnown ? <>
                            <p className="text-[10px] font-medium leading-tight text-[#d6e6eb] sm:text-xs">{shuttle.finalPrice ? (isEnglish ? 'Final price' : 'Precio final') : (isEnglish ? 'Reference price' : 'Precio de referencia')}</p>
                            <p className="mt-0.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#a5eef1] sm:text-3xl">Q{shuttle.price.toLocaleString(locale)}</p>
                            {shuttle.type === 'shared' && <p className="mt-1 text-[11px] leading-tight text-[#d6e6eb]">{t('perPerson')}</p>}
                        </> : <p className="max-w-24 text-sm font-semibold leading-snug text-[#a5eef1]">{isEnglish ? 'Request a quote' : 'Consultar precio'}</p>}
                    </div>
                </div>
                {photo && !imageError && <div className="absolute bottom-2 left-3 right-3 flex flex-wrap items-center gap-x-1 rounded-lg bg-black/55 px-2 py-1 text-[10px] leading-4 text-white/90">
                    <a href={photo.source} className="relative z-20 underline underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" target="_blank" rel="noopener noreferrer" title={photo.title}>{isEnglish ? 'Photo' : 'Foto'}: {photo.author}</a>
                    <span aria-hidden="true">·</span>
                    <a href={photo.licenseUrl} className="relative z-20 underline underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" target="_blank" rel="noopener noreferrer">{photo.license}</a>
                    <span className="sr-only">{isEnglish ? 'Resized and displayed cropped.' : 'Redimensionada y mostrada con recorte.'}</span>
                </div>}
            </div>
            <div className={`flex min-w-0 flex-1 flex-col gap-3 p-4 sm:gap-5 sm:p-6 ${detail ? "lg:p-8" : ""}`}>
                {journey ? <header className="min-w-0">
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{isEnglish ? 'Overnight shuttle' : 'Shuttle nocturno'}</span>
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Clock aria-hidden="true" size={14} />{translateDuration(shuttle.duration || '')}</span>
                        <span className="text-xs text-muted-foreground">{isEnglish ? 'Daily' : 'Diario'}</span>
                    </div>
                    <ol aria-label={isEnglish ? 'Journey itinerary' : 'Itinerario del viaje'} className="relative space-y-4 pl-5 before:absolute before:bottom-6 before:left-[5px] before:top-3 before:border-l before:border-dashed before:border-primary/55">
                        <li className="relative grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                            <span aria-hidden="true" className="absolute -left-5 top-2 h-3 w-3 rounded-full border-2 border-primary bg-card" />
                            <div className="min-w-0"><p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{isEnglish ? 'Departure' : 'Salida'}</p><h3 className="mt-1 text-lg font-semibold leading-tight">{localizeShuttlePlace(shuttle.origin, locale)}</h3><p className="mt-1 text-sm text-muted-foreground">Talanquera · {isEnglish ? 'No hotel pickup' : 'Sin recogida en hotel'}</p></div>
                            <span className="text-xl font-semibold tracking-tight tabular-nums">{journey.departure}</span>
                        </li>
                        <li className="relative">
                            <span aria-hidden="true" className="absolute -left-[17px] top-2 h-1.5 w-1.5 rounded-full bg-primary/65" />
                            <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-sm"><span className="font-medium">{isEnglish ? 'Via Antigua' : 'Vía Antigua'}</span><span className="ml-2 text-xs text-muted-foreground">{isEnglish ? 'No vehicle change' : 'Sin cambio de vehículo'}</span></div>
                        </li>
                        <li className="relative grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                            <span aria-hidden="true" className="absolute -left-5 top-2 h-3 w-3 rounded-full bg-primary" />
                            <div className="min-w-0"><p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{isEnglish ? 'Arrival · next day' : 'Llegada · día siguiente'}</p><h3 className="mt-1 text-lg font-semibold leading-tight">{localizeShuttlePlace(shuttle.destination, locale)}</h3><p className="mt-1 text-sm text-muted-foreground">{isEnglish ? 'Bus parking lot' : 'Estacionamiento de buses'}</p></div>
                            <span className="text-xl font-semibold tracking-tight tabular-nums">{journey.arrival}</span>
                        </li>
                    </ol>
                </header> : <header className="min-w-0">
                    <p className="mb-1 text-xs font-medium text-muted-foreground sm:mb-2">{isEnglish ? 'Route' : 'Trayecto'}</p>
                    <h3 className="relative grid gap-1.5 pl-6 text-lg sm:gap-3 font-semibold leading-snug tracking-[-0.025em] sm:text-xl">
                        <span aria-hidden="true" className="absolute bottom-3 left-[5px] top-3 border-l border-dashed border-primary/60" />
                        <span className="relative break-words"><span aria-hidden="true" className="absolute -left-6 top-2 h-3 w-3 rounded-full border-2 border-primary bg-card" />{localizeShuttlePlace(shuttle.origin, locale)}</span>
                        <span className="relative break-words"><span aria-hidden="true" className="absolute -left-6 top-2 h-3 w-3 rounded-full bg-primary" />{localizeShuttlePlace(shuttle.destination, locale)}</span>
                    </h3>
                    {flags.length > 0 && <div className="mt-2 flex flex-wrap gap-2 sm:mt-3">{flags.map(flag => <span key={flag} className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">{flag}</span>)}</div>}
                    {detail && minimum > 1 && <p className="mt-2 text-xs font-medium text-muted-foreground">{isEnglish ? 'Minimum passengers' : 'Mínimo de pasajeros'}: {minimum}</p>}
                </header>}
                <div className={`flex flex-wrap items-center justify-between gap-2 sm:mt-auto sm:gap-3 ${detail ? "border-t border-border/70 pt-4" : "sm:order-last"}`}>
                    <button type="button" onClick={() => onBook(shuttle)}
                        className={`${cardAction} ${detail ? "w-full sm:w-full justify-center" : ""} relative z-20 border-[#a9eaf0] bg-[#97e5ec] text-[#080f13] hover:bg-[#b4eef0]`}>
                        {isEnglish ? 'Request booking' : 'Solicitar reserva'}
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </button>
                    {showRouteLink && <Link href={`/${locale}/shuttles/${shuttleRouteSlug(shuttle)}`} aria-label={isEnglish ? `Route details: ${localizeShuttlePlace(shuttle.origin, locale)} to ${localizeShuttlePlace(shuttle.destination, locale)}` : `Detalles: ${shuttle.origin} a ${shuttle.destination}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline after:absolute after:inset-0 after:z-10 after:rounded-[24px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-primary focus-visible:after:outline-offset-[-3px]">
                        {isEnglish ? 'Route details' : 'Detalles de la ruta'}
                    </Link>}
                    <p className="basis-full text-xs leading-relaxed text-muted-foreground">{shuttle.finalPrice ? (isEnglish ? 'We confirm availability before payment.' : 'Confirmamos disponibilidad antes del pago.') : (isEnglish ? 'Availability and the final total are confirmed before payment.' : 'Confirmamos disponibilidad e importe final antes del pago.')}</p>
                </div>
                {!journey && <dl className="space-y-2 border-y border-border/70 py-3 sm:space-y-3 sm:py-4">
                    {shuttle.duration && <div className="flex items-start gap-3">
                        <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{t('durationLabel')}</dt>
                            <dd className="mt-1 text-sm font-medium">{translateDuration(shuttle.duration)}</dd>
                        </div>
                    </div>}
                    <div className="flex items-start gap-3">
                        <CalendarClock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <div className="min-w-0 flex-1">
                            <dt className="text-xs text-muted-foreground">{t('scheduleLabel')}</dt>
                            <dd className="mt-2">
                                {shuttle.schedule.length > 0 ? <ul className="space-y-2">{shuttle.schedule.map((schedule, index) => {
                                    const parsed = parseSimpleSchedule(translateSchedule(schedule));
                                    return <li key={index} className="min-w-0 rounded-xl border border-border/70 bg-muted/25 px-3 py-2.5 text-sm leading-relaxed text-foreground">
                                        {parsed ? <div className="flex flex-wrap items-center gap-x-2 gap-y-1" data-shuttle-simple-schedule>
                                            <span className="font-semibold tabular-nums"><span className="sr-only">{isEnglish ? "Departure: " : "Salida: "}</span>{parsed.departure}</span>
                                            <span aria-hidden="true" className="flex-1 min-w-4 border-t border-dashed border-primary/50" />
                                            <ArrowRight aria-hidden="true" size={13} className="shrink-0 text-primary" />
                                            <span className="font-semibold tabular-nums"><span className="sr-only">{isEnglish ? "Arrival: " : "Llegada: "}</span>{parsed.arrival}</span>
                                            {parsed.qualifier && <span className="basis-full text-xs text-muted-foreground">{parsed.qualifier}</span>}

                                        </div> : <span className="block whitespace-pre-line break-words">{translateSchedule(schedule).split(/\s*\|\s*/).join("\n")}</span>}
                                    </li>;
                                })}</ul> : <p className="text-sm text-muted-foreground">{isEnglish ? 'Confirm schedule' : 'Consultar horario'}</p>}
                            </dd>
                        </div>
                    </div>
                </dl>}
                {!journey && shuttle.description && <div className={`flex items-start gap-2 leading-relaxed text-muted-foreground ${detail ? "rounded-xl border border-border/70 bg-muted/25 p-3 text-sm" : "text-xs"}`}><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div>{detail && <p className="mb-1 font-semibold text-foreground">{isEnglish ? "Travel notes" : "Detalles del viaje"}</p>}<p>{localizeShuttleDescription(shuttle.description, locale)}</p></div></div>}

            </div>
        </article>
    );
}
