'use client';

import { useEffect, useMemo, useRef, useState, useId } from 'react';
import { Search, MapPin, X, Compass, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useTranslations, useLocale } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CATEGORIES } from './constants';
import { MapDirectory } from './components/MapDirectory';
import { filterMapPoints, selectMapPoints, type MapCatalog } from './lib/mapPoints';
import { getCanonicalTownSlug } from '../rutas-magicas/lib/townSlugs';
import { atitlanTowns } from '../rutas-magicas/lago-atitlan/data';

function MapLoading() {
  const t = useTranslations('Map');
  return <div role="status" className="grid h-[56svh] min-h-[420px] sm:h-[62vh] w-full place-items-center bg-muted/40 text-sm text-muted-foreground">{t('locating')}</div>;
}

const MapClient = dynamic(() => import('./MapClient'), {
  ssr: false,
  loading: MapLoading,
});

interface MapSearchProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function MapSearch({ searchQuery, onSearchChange }: MapSearchProps) {
  const t = useTranslations('Map');
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative w-full max-w-xl">
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
      <label htmlFor={id} className="sr-only">{t('search')}</label>
      <input ref={ref} id={id} type="search" autoComplete="off" value={searchQuery}
        placeholder={t('searchPlaceholder')}
        onChange={event => onSearchChange(event.target.value)}
        className="min-h-[52px] w-full rounded-full border border-border bg-card py-3 pl-12 pr-14 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-search-cancel-button]:appearance-none"
      />
      {searchQuery && <button type="button" aria-label={t('clearSearch')} onClick={() => { onSearchChange(''); ref.current?.focus(); }}
        className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        <X aria-hidden="true" className="h-4 w-4" />
      </button>}
    </div>
  );
}

export default function MapPageClient({ catalog }: { catalog: MapCatalog }) {
  const t = useTranslations('Map');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const tRoutes = useTranslations('Data.routes');
  const selectedSlug = getCanonicalTownSlug(searchParams?.get('town') ?? '');
  const microRoute = searchParams?.get('microRoute') ?? null;
  const basePoints = useMemo(() => selectMapPoints(catalog.points, selectedSlug, microRoute), [catalog.points, selectedSlug, microRoute]);
  const points = useMemo(() => filterMapPoints(basePoints, searchQuery), [basePoints, searchQuery]);
  const totalCount = basePoints.length;
  const visibleCount = points.length;
  const unavailable = catalog.status === 'unavailable' && totalCount === 0;
  const selectedTown = selectedSlug && tRoutes.has(`${selectedSlug}.title`) ? tRoutes(`${selectedSlug}.title`) : null;

  useEffect(() => {
    const legacyRoute = searchParams?.get('route');
    if (!legacyRoute) return;

    const isTown = atitlanTowns.some((town) => town.slug === legacyRoute);
    const townWithMicroRoute = atitlanTowns.find((town) =>
      town.microRoutes.some((route) => route.id === legacyRoute)
    );

    const params = new URLSearchParams(searchParams.toString());
    params.delete('route');
    if (isTown) params.set('town', legacyRoute);
    else if (townWithMicroRoute) params.set('microRoute', legacyRoute);

    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return (
    <div className="relative isolate min-h-screen bg-background text-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_15%_0%,hsl(var(--primary)/0.08),transparent_65%)]" />
      <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
        <header className="mb-6 max-w-3xl sm:mb-8">
          <div className="mb-4 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">
            <Compass aria-hidden="true" className="h-4 w-4" />{t('badge')}
          </div>
          <h1 className="text-[clamp(2.3rem,5vw,4.5rem)] font-semibold leading-[1.05] tracking-[-0.05em]">
            {t('titleTop')} <span className="block text-primary sm:inline">{t('titleGradient')}</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{t('description')}</p>
        </header>

        <section aria-label={t('titleTop')} className="overflow-hidden rounded-[24px] border border-border/80 bg-card">
          <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <MapSearch searchQuery={searchQuery} onSearchChange={setSearchQuery} />
            <div className="flex flex-wrap items-center gap-x-3">
              <div role="status" className="flex items-center gap-2 text-xs text-muted-foreground sm:text-sm">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                {unavailable ? (locale === 'es' ? 'Lugares temporalmente no disponibles' : 'Places temporarily unavailable') : searchQuery.trim() ? (locale === 'es' ? `${visibleCount} coincidencias de ${totalCount} lugares` : `${visibleCount} matches out of ${totalCount} places`) : `${totalCount} ${t('stats.places')}`}
              </div>
              {visibleCount > 0 && <a href="#map-directory" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{locale === 'es' ? 'Ver listado' : 'View list'}</a>}
            </div>
          </div>
          {selectedTown && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-primary/5 px-4 py-3 sm:px-5">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">{locale === 'es' ? 'Explorando' : 'Exploring'}</p><p className="font-semibold">{selectedTown}</p></div>
            <div className="flex flex-wrap gap-2"><Link href={`/${locale}/rutas-magicas/lago-atitlan/${selectedSlug}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary/30 px-4 text-sm font-medium">{locale === 'es' ? 'Ver pueblo y experiencias' : 'Town and experiences'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link><Link href={`/${locale}/mapa`} className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground">{locale === 'es' ? 'Todo el lago' : 'Entire lake'}</Link></div>
          </div>}
          <div className="relative">
            <MapClient points={points} hideAtmosphere />
          </div>
          {!unavailable && visibleCount === 0 && <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{totalCount === 0 ? t('empty.title') : t('empty.noResultsTitle')}</p>
              <p className="mt-1 text-sm text-muted-foreground">{totalCount === 0 ? (locale === 'es' ? 'Consulta el mapa o vuelve a intentarlo más tarde.' : 'Explore the map or try again later.') : t('empty.noResultsDescription')}</p>
            </div>
            {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="min-h-[44px] rounded-full border border-primary/30 bg-primary/5 px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('clearSearch')}</button>}
          </div>}
        </section>

        <section className="mt-5 rounded-[24px] border border-border/80 bg-card/70 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><MapPin aria-hidden="true" className="h-4 w-4 text-primary" />{t('legend.title')}</h2>
            <span className="text-xs text-muted-foreground">{CATEGORIES.length} {t('legend.categories')}</span>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map(({ key, icon: Icon, color }) => (
              <li key={key} className="flex min-w-0 items-center gap-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{t(`categories.${key}`)}</span>
              </li>
            ))}
          </ul>
        </section>

        <MapDirectory points={points} selectedTown={selectedSlug} />

        <section className="mt-8 flex flex-col items-start justify-between gap-5 rounded-[24px] border border-border/80 bg-card p-5 sm:p-7 lg:flex-row lg:items-center">
          <div><h2 className="text-xl font-semibold tracking-tight">{t('cta.title')}</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('cta.description')}</p></div>
          <Link href={`/${locale}/contacto`} className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-5 text-sm font-semibold text-[#080f13] hover:bg-[#b4eef0] hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            {t('cta.button')}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
