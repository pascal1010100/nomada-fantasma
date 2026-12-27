'use client';

import { normalizeId, normalizeSlug, Tour } from '@/app/lib/types';
import { findLocalExperience, experienceLocale } from '@/app/lib/local-experiences';
import { formatTourTimeDisplay } from '@/app/lib/tours';
import { Clock, MapPin, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import Image from "next/image";
import { useState } from "react";
import { cardSurface, cardAction } from '@/app/components/ui/cardStyles';
import { useLocale, useTranslations } from 'next-intl';

interface TourCardProps {
  tour: Tour;
  puebloSlug: string;
  className?: string;
}

export default function TourCard({ tour, puebloSlug, className = '' }: TourCardProps) {
  const t = useTranslations('Tours');
  const tourSlug = (normalizeSlug(tour.slug) ?? normalizeId(tour.id))?.toLowerCase();
  const td = useTranslations('Data.tours');
  const locale = useLocale();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const cover = tour.image_url?.trim() || '/images/tours/default-tour.svg';
  if (!tourSlug) return null;

  const local = findLocalExperience(tourSlug, puebloSlug);
  const language = experienceLocale(locale);
  // Fallback to original values if translation doesn't exist yet
  const name = local?.copy[language].title ?? (td.has(`${tourSlug}.title`) ? td(`${tourSlug}.title`) : td.has(`${tourSlug}.name`) ? td(`${tourSlug}.name`) : (tour.name ?? tour.title ?? 'Tour'));
  const description = local?.copy[language].summary ?? (td.has(`${tourSlug}.summary`) ? td(`${tourSlug}.summary`) : td.has(`${tourSlug}.description`) ? td(`${tourSlug}.description`) : tour.description);
  const meeting_point = local?.meeting[language] ?? (td.has(`${tourSlug}.meetingPoint`) ? td(`${tourSlug}.meetingPoint`) : td.has(`${tourSlug}.meeting_point`) ? td(`${tourSlug}.meeting_point`) : tour.meeting_point);
  const pickupTime = tour.pickup_time?.trim() || '';
  const pickupTimeLabel = formatTourTimeDisplay(pickupTime);
  const durationLabel = local?.duration[language] ?? (td.has(`${tourSlug}.durationLabel`) ? td(`${tourSlug}.durationLabel`) : typeof tour.duration_hours === 'number' && tour.duration_hours > 0 ? `${tour.duration_hours} ${t('hours', { count: tour.duration_hours })}` : (locale === 'es' ? 'Duración por confirmar' : 'Duration to be confirmed'));
  const timeLabel = pickupTime
    ? (locale === 'es' ? `Recogidas desde ${pickupTimeLabel}` : `Pickups start around ${pickupTimeLabel}`)
    : '';
  const priceValue = (tour.price_min ?? tour.price ?? 0);
  const priceMaxValue = (tour.price_max ?? tour.price_min ?? tour.price ?? 0);
  const priceKnown = !local && Number.isFinite(priceValue) && priceValue > 0;
  const hasPriceRange = priceMaxValue > priceValue;

  const href = `/${locale}/rutas-magicas/lago-atitlan/${puebloSlug}/tours/${tourSlug}`;

  return (
    <article className={`${cardSurface} border-border/80 transition-[border-color,box-shadow] duration-300 hover:border-primary/50 hover:shadow-[0_12px_40px_-22px_hsl(var(--primary)/0.25)] focus-within:ring-2 focus-within:ring-primary/30 motion-reduce:transition-none ${className}`}>
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <Image src={failedImage === cover ? '/images/tours/default-tour.svg' : cover} onError={() => setFailedImage(cover)} alt="" fill
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] group-focus-within:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none"
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
        <div>
          <h3 className="text-xl sm:text-2xl font-semibold leading-tight tracking-[-0.04em] text-foreground">{name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        </div>
        <div className="space-y-2.5 text-sm text-muted-foreground">
          <div className="flex items-start gap-2.5">
            <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 break-words">{durationLabel}</span>
          </div>
          {timeLabel && <p className="pl-[26px] text-xs leading-relaxed">{timeLabel}</p>}
          {meeting_point && <div className="flex items-start gap-2.5">
            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 break-words">{meeting_point}</span>
          </div>}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
          <div>
            {local ? <span className="text-xs text-muted-foreground">{local.payment.quantity === 'per_pair' ? (locale === 'es' ? 'Total para dos' : 'Total for two') : (locale === 'es' ? 'Por paquete' : 'Per package')}</span> : priceKnown && <span className="text-xs text-muted-foreground">{hasPriceRange ? t('fromPrice') : t('perPerson')}</span>}
            <div className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-foreground">{local ? 'US$' + local.payment.unitUsd : priceKnown ? `Q${priceValue.toLocaleString(locale)}` : (locale === 'es' ? 'Consultar precio' : 'Request a quote')}</div>
          </div>
          <Link href={href} aria-label={t('detailsAria', { title: name })} className={`${cardAction} border-primary/30 bg-primary/5 text-foreground after:absolute after:inset-0 after:z-20 after:rounded-[24px] after:content-[''] group-hover:border-primary/60 group-hover:bg-primary/10`}>
            {t('viewDetails')}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
          </Link>
        </div>
      </div>
    </article>
  );
}
