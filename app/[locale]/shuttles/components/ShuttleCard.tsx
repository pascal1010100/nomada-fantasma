'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Users, ArrowRight, Clock, CalendarClock, MapPin } from 'lucide-react';
import { ShuttleRoute } from '@/types/shuttle';
import { useLocale, useTranslations } from 'next-intl';
import { getDestinationImage } from '../utils/destinationImages';

interface ShuttleCardProps {
    shuttle: ShuttleRoute;
    onBook: (shuttle: ShuttleRoute) => void;
}

export default function ShuttleCard({ shuttle, onBook }: ShuttleCardProps) {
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
            .replace(/\bdía siguiente\b/gi, 'next day')
            .replace(/\bsolo jueves y domingos\b/gi, 'Only Thu & Sun')
            .replace(/\bcambio\b/gi, 'transfer')
            .replace(/\bescala\b/gi, 'stopover');
    };
    const translateDuration = (value: string) => {
        if (!locale.startsWith('en')) return value;
        return value
            .replace(/\bnoche\b/gi, 'Night')
            .replace(/\bdía completo\b/gi, 'Full day')
            .replace(/\bhoras\b/gi, 'hours')
            .replace(/\baprox\.\b/gi, 'approx.')
            .replace(/\bpernocta\b/gi, 'overnight');
    };
    // Usar imagen del destino específico
    const remote = (shuttle.image || '').trim();
    const isLocal = remote.startsWith('/');
    const candidate = isLocal && remote ? remote : getDestinationImage(shuttle.destination);
    const destinationImage = imageError ? '/images/shuttles/default-shuttle.svg' : candidate;
    const isEnglish = locale.startsWith('en');
    const priceKnown = Number.isFinite(shuttle.price) && shuttle.price > 0;
    const flags = [
        isDirect && !hasScale ? (isEnglish ? 'Direct' : 'Directo') : hasScale && !isDirect ? (isEnglish ? 'Stopover' : 'Con escala') : null,
        isLimitedDays ? (isEnglish ? 'Limited days' : 'Días específicos') : null,
        isOvernight ? (isEnglish ? 'Overnight' : 'Pernocta') : null,
    ].filter(Boolean);

    return (
        <article data-shuttle-card className="group relative isolate flex h-full min-w-0 flex-col overflow-hidden rounded-[24px] border border-border/80 bg-card text-foreground transition-colors hover:border-primary/35 focus-within:border-primary/50 motion-reduce:transition-none">
            <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                <Image
                    src={destinationImage}
                    alt=""
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
                    onError={() => setImageError(true)}
                    sizes="(min-width:1280px) 33vw, (min-width:768px) 50vw, 100vw"
                />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/30" />
                <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#101923]/85 px-3 py-1.5 text-xs font-medium text-white">
                    <Users aria-hidden="true" className="h-3.5 w-3.5 text-[#97e5ec]" />
                    {shuttle.type === 'shared' ? t('sharedType') : t('privateType')}
                </div>
            </div>
            <div className="flex flex-1 flex-col gap-4 p-4 sm:gap-5 sm:p-6">
                <header className="min-w-0">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">{isEnglish ? 'Route' : 'Trayecto'}</p>
                    <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg sm:text-xl font-semibold leading-snug tracking-[-0.025em]">
                        <span className="break-words">{shuttle.origin}</span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                        <span className="break-words">{shuttle.destination}</span>
                    </h3>
                    {flags.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{flags.map(flag => <span key={flag} className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">{flag}</span>)}</div>}
                </header>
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
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-5 text-sm font-semibold text-[#080f13] transition-colors hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none sm:w-auto">
                        {isEnglish ? 'Request booking' : 'Solicitar reserva'}
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </button>
                    <p className="basis-full text-xs leading-relaxed text-muted-foreground">{isEnglish ? 'Availability is confirmed after your request.' : 'La disponibilidad se confirma después de tu solicitud.'}</p>
                </div>
            </div>
        </article>
    );
}
