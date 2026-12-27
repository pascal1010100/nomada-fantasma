'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useDeferredValue } from 'react';
import Link from 'next/link';
import { ArrowDown } from 'lucide-react';
import PartnerCollection from './components/PartnerCollection';
import { selectPartnerExperiences } from '@/app/lib/partner-experiences';
import HeroSection from './components/HeroSection';
import FilteredRoutesWrapper from './components/FilteredRoutesWrapper';
import { Region, Route } from './lib/types';
import { useLocale, useTranslations } from 'next-intl';

interface RutasMagicasClientProps {
  routes: Route[];
}

export default function RutasMagicasClient({ routes }: RutasMagicasClientProps) {
  const t = useTranslations('Routes');
  const locale = useLocale();
  const interests = locale === 'es' ? ['Café','Naturaleza','Cultura','Yoga','Kayak','Volcán','Buceo'] : ['Coffee','Nature','Culture','Yoga','Kayak','Volcano','Diving'];
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('q') || '';
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const region = searchParams.get('region') as Region | null;

  const partnerExperiences = !region || region === 'america' ? selectPartnerExperiences({ query: deferredSearchQuery }) : [];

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
      {/* Background Effects */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0 nf-grid opacity-20" />
        <div className="absolute inset-0 nf-vignette" />
        <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-background/95" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(99,102,241,0.05)_0%,transparent_50%)] dark:bg-[radial-gradient(circle_at_50%_0%,rgba(168,85,247,0.05)_0%,transparent_50%)]" />
      </div>

      <div className="relative nf-page-safe-loose">
        <HeroSection onSearch={handleSearch} searchQuery={searchQuery} />

        <div className="relative z-10">
          <div id="destinos" className="nf-scroll-mt-nav max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 md:pt-14 md:pb-16 lg:pt-16 lg:pb-20">
            <div className="mx-auto mb-10 max-w-3xl text-center md:mb-14">
              <div className="mb-4 inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.24em] text-primary">
                {t('sectionEyebrow')}
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {t('sectionTitle')}
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {t('sectionDescription')}
              </p>
            </div>
            <div className="mb-6 flex flex-wrap items-center justify-center gap-2" role="group" aria-label={locale === 'es' ? 'Explorar por interés' : 'Explore by interest'}>
              <span className="basis-full pb-1 text-center text-xs font-medium uppercase tracking-widest text-muted-foreground">{locale === 'es' ? 'Explora por interés' : 'Explore by interest'}</span>
              {[locale === 'es' ? 'Todos' : 'All', ...interests].map((interest,index) => {
                const value = index === 0 ? '' : interest;
                const selected = searchQuery.toLowerCase() === value.toLowerCase();
                return <button key={interest} type="button" aria-pressed={selected} onClick={() => handleSearch(value)} className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${selected ? 'border-primary/60 bg-primary/15 text-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'}`}>{interest}</button>;
              })}
            </div>
            {partnerExperiences.length > 0 && <div className="mb-6 text-center"><Link href="#experiencias-aliadas" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-5 text-sm font-semibold text-foreground hover:border-primary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{locale === 'es' ? 'Experiencias GuateRaw Travel' : 'GuateRaw Travel experiences'}<ArrowDown aria-hidden="true" className="h-4 w-4 text-primary" /></Link></div>}
            <FilteredRoutesWrapper
              routes={routes}
              region={region || undefined}
              searchQuery={deferredSearchQuery}
              onClearSearch={clearSearch}
              hasPartnerMatches={partnerExperiences.length > 0}
            />
            {partnerExperiences.length > 0 && <div className="mt-12 sm:mt-16"><PartnerCollection experiences={partnerExperiences} locale={locale} /></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
