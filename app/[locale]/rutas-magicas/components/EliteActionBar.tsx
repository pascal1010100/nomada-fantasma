'use client';

import Link from 'next/link';
import { Map, ArrowDown } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';

interface EliteActionBarProps {
  title: string;
  slug: string;
  onExperiencesClick?: () => void;
}

export default function EliteActionBar({ title, slug, onExperiencesClick }: EliteActionBarProps) {
  const t = useTranslations('Town');
  const locale = useLocale();

  return (
    <div className="relative isolate mb-8 flex flex-col items-start justify-between gap-5 overflow-hidden rounded-[24px] border border-border/80 bg-card p-5 sm:mb-10 sm:p-6 lg:flex-row lg:items-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 nf-grid opacity-[0.08]" />
      <div className="min-w-0">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">{t('actionTitle', { name: title })}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t('actionSubtitle')}</p>
      </div>
      <div className="grid w-full gap-2 sm:flex sm:flex-wrap sm:gap-3 lg:w-auto">
        <Link href={`/${locale}/mapa?town=${slug}`} className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-border bg-background/70 px-5 text-sm font-semibold text-foreground hover:border-primary/50 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:flex-none">
          <Map aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />{t('actionMap')}
        </Link>
        <button type="button" onClick={onExperiencesClick} className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-5 text-sm font-semibold text-[#080f13] hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:flex-none">
          {t('actionExperiences')}<ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
