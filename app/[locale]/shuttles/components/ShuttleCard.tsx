'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { shuttleRouteSlug, localizeShuttlePlace } from '../utils/routeSlugs';
import { cardSurface, cardAction } from '@/app/components/ui/cardStyles';
import { Users, ArrowRight, Clock, CalendarClock, MapPin } from 'lucide-react';
import { ShuttleRoute } from '@/types/shuttle';
import { useLocale, useTranslations } from 'next-intl';
import { getDestinationImage } from '../utils/destinationImages';

interface ShuttleCardProps {
    shuttle: ShuttleRoute;
    onBook: (shuttle: ShuttleRoute) => void;
    showRouteLink?: boolean;
    featured?: boolean;
}

export default function ShuttleCard({ shuttle, onBook, showRouteLink = true, featured = false }: ShuttleCardProps) {
    const t = useTranslations('Shuttles.card');
    const locale = useLocale();
    const [imageError, setImageError] = useState(false);
    const scheduleText = shuttle.schedule.join(' ').toLowerCase();
    const hasScale = (shuttle.description || '').toLowerCase().includes('escala') || scheduleText.includes('escala') || scheduleText.includes('cambio') || scheduleText.includes('stopover');
    const isDirect = /(?:^|[|\s])(?:directo|direct):/.test(scheduleText);
    const isOvernight = scheduleText.includes('pernocta') || scheduleText.includes('día siguiente') || scheduleText.includes('night') || scheduleText.includes('overnight') || scheduleText.includes('noche');
    const isLimitedDays = scheduleText.includes('jueves') || scheduleText.includes('domingos') || scheduleText.includes('thursday') || scheduleText.includes('sunday');
    const translateSchedule = (value: string) => {
        if (!locale.startsWith('en')) return value;
        return value
            .replace(/^Opción\s*([A-Z])/i, 'Option $1')
            .replace(/^Opción\s*(\d+)/i, 'Option $1')
            .replace(/^Directo:/i, 'Direct:')
            .replace(/\bpernocta en antigua\b/gi, 'overnight in Antigua')
            .replace(/\b4h en mercado\b/gi, '4h at the market')
            .replace(/\b1h stop \+ cambio\b/gi, '1h stop + transfer')
            .replace(/\bdía siguiente\b/gi, 'next day')
            .replace(/\bsolo jueves y domingos\b/gi, 'Only Thu & Sun')
            .replace(/\bcambio\b/gi, 'transfer')
            .replace(/\bescala\b/gi, 'stopover');
    };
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
    const candidate = isLocal && remote ? remote : getDestinationImage(shuttle.destination);
    const destinationImage = imageError ? '/images/shuttles/default-shuttle.svg' : candidate;
    const isEnglish = locale.startsWith('en');
    const isSemuc = /lanqu[ií]n|semuc/i.test(shuttle.destination);
    const staysOvernight = /pernocta en|overnight in/i.test(scheduleText);
    const priceKnown = Number.isFinite(shuttle.price) && shuttle.price > 0;
    const flags = [
        isDirect && !hasScale ? (isEnglish ? 'Direct' : 'Directo') : hasScale && !isDirect ? (isEnglish ? 'Stopover' : 'Con escala') : null,
        isLimitedDays ? (isEnglish ? 'Limited days' : 'Días específicos') : null,
        isOvernight ? (staysOvernight ? (isEnglish ? 'Overnight stop' : 'Pernocta') : (isEnglish ? 'Night shuttle' : 'Shuttle nocturno')) : null,
    ].filter(Boolean);

    return (
        <article data-shuttle-card className={`${cardSurface} ${featured ? 'ring-1 ring-primary/60' : ''} group border-border/80 transition-[border-color,box-shadow] duration-300 hover:border-primary/35 hover:shadow-lg focus-within:border-primary/50 motion-reduce:transition-none`}>
            <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                <Image
                    src={isSemuc && !imageError ? "https://commons.wikimedia.org/wiki/Special:FilePath/Semuc_Champey%2C_Guatemala.jpg?width=960" : destinationImage}
                    unoptimized={isSemuc && !imageError}
                    alt=""
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
                    onError={() => setImageError(true)}
                    sizes="(min-width:1280px) 33vw, (min-width:768px) 50vw, 100vw"
                />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/30" />
                {isSemuc && !imageError && <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden opacity-0 transition-opacity duration-700 motion-safe:group-hover:opacity-100"><div className="absolute -inset-[30%] -translate-x-1/3 rotate-12 bg-gradient-to-r from-transparent via-cyan-100/20 to-transparent transition-transform duration-[1800ms] ease-out motion-safe:group-hover:translate-x-1/3" /></div>}
                {featured && <span className="absolute right-3 top-4 rounded-full bg-[#97e5ec] px-3 py-1.5 text-xs font-semibold text-[#080f13]">{isEnglish ? 'Featured route' : 'Ruta destacada'}</span>}
                {isSemuc && !imageError && <a href="https://commons.wikimedia.org/wiki/File:Semuc_Champey,_Guatemala.jpg" target="_blank" rel="noreferrer" className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-[10px] text-white">Christopher Crouzet · CC BY-SA 3.0</a>}
                <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#101923]/85 px-3 py-1.5 text-xs font-medium text-white">
                    <Users aria-hidden="true" className="h-3.5 w-3.5 text-[#97e5ec]" />
                    {shuttle.type === 'shared' ? t('sharedType') : t('privateType')}
                </div>
            </div>
            <div className="flex flex-1 flex-col gap-4 p-4 sm:gap-5 sm:p-6">
                <header className="min-w-0">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">{isEnglish ? 'Route' : 'Trayecto'}</p>
                    <h3 className="relative grid gap-3 pl-6 text-lg font-semibold leading-snug tracking-[-0.025em] sm:text-xl">
                        <span aria-hidden="true" className="absolute bottom-3 left-[5px] top-3 border-l border-dashed border-primary/60" />
                        <span className="relative break-words"><span aria-hidden="true" className="absolute -left-6 top-2 h-3 w-3 rounded-full border-2 border-primary bg-card" />{localizeShuttlePlace(shuttle.origin, locale)}</span>
                        <span className="relative break-words"><span aria-hidden="true" className="absolute -left-6 top-2 h-3 w-3 rounded-full bg-primary" />{localizeShuttlePlace(shuttle.destination, locale)}</span>
                    </h3>
                    {flags.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{flags.map(flag => <span key={flag} className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">{flag}</span>)}</div>}
                </header>
                {featured && <p className="text-sm font-medium text-primary">{isEnglish ? 'Travel overnight and make the most of your next day.' : 'Viaja de noche y aprovecha el día siguiente.'}</p>}
                <dl className="space-y-3 border-y border-border/70 py-4">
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
                                {shuttle.schedule.length > 0 ? <ul className="space-y-2 border-l border-primary/25 pl-3">{shuttle.schedule.map((schedule, index) => <li key={index} className="break-words text-sm leading-relaxed text-foreground">{translateSchedule(schedule)}</li>)}</ul> : <p className="text-sm text-muted-foreground">{isEnglish ? 'Confirm schedule' : 'Consultar horario'}</p>}
                            </dd>
                        </div>
                    </div>
                </dl>
                {shuttle.description && <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{shuttle.description}</span></p>}
                <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
                    <div>
                        {priceKnown ? <>
                            <p className="text-xs text-muted-foreground">{t('from')}</p>
                            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">Q{shuttle.price.toLocaleString(locale)}</p>
                            {shuttle.type === 'shared' && <p className="text-xs text-muted-foreground">{t('perPerson')}</p>}
                        </> : <p className="text-base font-semibold">{isEnglish ? 'Request a quote' : 'Consultar precio'}</p>}
                    </div>
                    <button type="button" onClick={() => onBook(shuttle)}
                        className={`${cardAction} border-[#a9eaf0] bg-[#97e5ec] text-[#080f13] hover:bg-[#b4eef0]`}>
                        {isEnglish ? 'Request booking' : 'Solicitar reserva'}
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </button>
                    {showRouteLink && <Link href={`/${locale}/shuttles/${shuttleRouteSlug(shuttle)}`} aria-label={isEnglish ? `Route details: ${localizeShuttlePlace(shuttle.origin, locale)} to ${localizeShuttlePlace(shuttle.destination, locale)}` : `Detalles: ${shuttle.origin} a ${shuttle.destination}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
                        {isEnglish ? 'Route details' : 'Detalles de la ruta'}
                    </Link>}
                    <p className="basis-full text-xs leading-relaxed text-muted-foreground">{isEnglish ? 'Availability is confirmed after your request.' : 'La disponibilidad se confirma después de tu solicitud.'}</p>
                </div>
            </div>
        </article>
    );
}
