'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useDeferredValue } from 'react';
import HeroSection from './components/HeroSection';
import FilteredRoutesWrapper from './components/FilteredRoutesWrapper';
import { Region, Route } from './lib/types';
import { useTranslations } from 'next-intl';

interface RutasMagicasClientProps {
  routes: Route[];
}

export default function RutasMagicasClient({ routes }: RutasMagicasClientProps) {
  const t = useTranslations('Routes');
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('q') || '';
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const region = searchParams.get('region') as Region | null;

  // The URL is the source of truth. Next.js integrates native history updates
  // with useSearchParams, without a new server navigation for each keystroke.
  const handleSearch = useCallback((query: string) => {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    if (url.href !== window.location.href) window.history.replaceState(null, '', url.href);
  }, []);
  const clearSearch = useCallback(() => handleSearch(''), [handleSearch]);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="relative nf-page-safe-loose">
        <HeroSection onSearch={handleSearch} searchQuery={searchQuery} />

        <div className="relative z-10">
          <div id="destinos" className="nf-scroll-mt-nav mx-auto max-w-[1440px] px-4 pb-12 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-20">
            <div className="mb-8 grid gap-4 border-t border-border/70 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
              <div>
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
                {t('sectionEyebrow')}
              </div>
              <h2 className="max-w-2xl text-[clamp(1.8rem,3.5vw,3.25rem)] font-semibold leading-[1.12] tracking-[-0.045em] text-foreground">
                {t('sectionTitle')}
              </h2>
              </div>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground lg:justify-self-end">
                {t('sectionDescription')}
              </p>
            </div>
            <FilteredRoutesWrapper
              routes={routes}
              region={region || undefined}
              searchQuery={deferredSearchQuery}
              onClearSearch={clearSearch}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
