'use client';

import TourCard from './TourCard';
import { Compass } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Tour } from '@/app/lib/types';

interface ToursSectionProps {
  puebloSlug: string;
  className?: string;
  tours: Tour[];
}

export default function ToursSection({ puebloSlug, className = '', tours }: ToursSectionProps) {
  const t = useTranslations('Tours');

  if (tours.length === 0) {
    return null; // No mostrar la sección si no hay tours
  }

  return (
    <section className={`py-5 sm:py-7 ${className}`}>
      <div className="w-full">
        <div className="flex items-center mb-8">
          <div className="mr-3 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/20 bg-primary/5">
            <Compass aria-hidden="true" className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            {t('title')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6">
          {tours.map((tour) => (
            <TourCard
              key={tour.id}
              tour={tour}
              puebloSlug={puebloSlug}
            />
          ))}
        </div>

        <div className="mt-8 text-center">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t('sectionDesc')}
          </p>
        </div>
      </div>
    </section>
  );
}
