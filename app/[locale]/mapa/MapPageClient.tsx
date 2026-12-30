'use client';

import { useEffect, useMemo, useRef, useState, useId } from 'react';
import { Search, MapPin, X, Compass, ArrowUpRight, ChevronDown, ListFilter, Maximize2, Minimize2, Bus, Ghost } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useTranslations, useLocale } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMapControls } from './hooks/useMapControls';
import { MapDirectory } from './components/MapDirectory';
import { filterMapPoints, filterMapVisibility, selectMapPoints, type MapCatalog } from './lib/mapPoints';
import { getCanonicalTownSlug } from '../rutas-magicas/lib/townSlugs';
import { atitlanTowns } from '../rutas-magicas/lago-atitlan/data';

function MapLoading() {
  const t = useTranslations('Map');
  return <div role="status" className="nf-map-standard-height grid w-full place-items-center bg-muted/40 text-sm text-muted-foreground">{t('locating')}</div>;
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
  const [panoramic, setPanoramic] = useState(false);
  const [modes, setModes] = useState({ ghost: false, nomad: false });
  const [selectedPointId, setSelectedPointId] = useState<string>();
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  const { activeCats, toggleCat } = useMapControls();
  const tRoutes = useTranslations('Data.routes');
  const microRoute = searchParams?.get('microRoute') ?? null;
  const routeTown = microRoute ? atitlanTowns.find(town => town.microRoutes.some(route => route.id === microRoute)) : undefined;
  const selectedSlug = routeTown?.slug ?? getCanonicalTownSlug(searchParams?.get('town') ?? '');
  const routeTitle = routeTown?.microRoutes.find(route => route.id === microRoute)?.title;
  const basePoints = useMemo(() => selectMapPoints(catalog.points, selectedSlug, microRoute), [catalog.points, selectedSlug, microRoute]);
  const searchPoints = useMemo(() => filterMapPoints(basePoints, searchQuery), [basePoints, searchQuery]);
  const points = useMemo(() => filterMapVisibility(searchPoints, activeCats, modes.ghost, modes.nomad), [searchPoints, activeCats, modes]);
  const visibleSelection = points.some(point => point.id === selectedPointId) ? selectedPointId : undefined;
  const towns = useMemo(() => [...new Set(catalog.points.map(point => point.townSlug).filter((slug): slug is string => Boolean(slug)))].sort(), [catalog.points]);
  const en = locale === 'en';
  const changeTown = (slug: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('microRoute');
    params.delete('route');
    if (slug) params.set('town', slug); else params.delete('town');
    setSearchQuery(''); setSelectedPointId(undefined); setFocusRequest(null);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  const focusPoint = (id: string) => {
    setSelectedPointId(id);
    setFocusRequest({ id });
    if (panoramic || window.matchMedia('(max-width: 1023px)').matches) {
      document.getElementById('map-viewport')?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  };
  const selectPoint = (id: string) => { setSelectedPointId(id); setFocusRequest(null); };
  const toggleMode = (mode: 'ghost' | 'nomad') => {
    if (mode === 'ghost' && !modes.ghost && !activeCats.has('landmark')) toggleCat('landmark');
    setModes(prev => mode === 'ghost'
      ? { ghost: !prev.ghost, nomad: false }
      : { ghost: false, nomad: !prev.nomad });
  };
  const totalCount = basePoints.filter(point => !point.isGhost || modes.ghost).length;
  const ghostCount = basePoints.filter(point => point.isGhost).length;
  const visibleCount = points.length;
  const unavailable = catalog.status === 'unavailable' && totalCount === 0;
  const selectedTown = selectedSlug && tRoutes.has(`${selectedSlug}.title`) ? tRoutes(`${selectedSlug}.title`) : atitlanTowns.find(town => town.slug === selectedSlug)?.title;
  const townLabel = (slug: string) => tRoutes.has(`${slug}.title`) ? tRoutes(`${slug}.title`) : atitlanTowns.find(town => town.slug === slug)?.title ?? slug.replaceAll('-', ' ');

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
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] bg-[radial-gradient(ellipse_at_75%_0%,hsl(var(--primary)/0.10),transparent_65%)]" />
      <div className="nf-map-page mx-auto max-w-[1680px] px-2 pb-10 sm:px-6 sm:pb-16 lg:px-8">
        <header className="mb-3 flex flex-col gap-1 px-2 sm:mb-5 sm:gap-2 sm:px-0 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-primary sm:mb-2 sm:text-xs">
              <Compass aria-hidden="true" className="h-4 w-4" />{en ? 'Lake Atitlán · Guatemala' : 'Lago de Atitlán · Guatemala'}
            </div>
            <h1 className="text-[clamp(1.75rem,6.5vw,2.15rem)] font-semibold leading-[1.08] tracking-[-0.045em] sm:text-[clamp(2.15rem,3.5vw,3.65rem)]">
              {en ? 'Lake Atitlán map' : 'Mapa del Lago de Atitlán'}<span className="text-primary">.</span>
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:mt-2 sm:text-base">{en ? 'Boat docks, ATMs and useful places in the towns around Lake Atitlán.' : 'Muelles, cajeros y lugares útiles de los pueblos del Lago de Atitlán.'}</p>
          </div>
          <div className="hidden flex-wrap gap-x-4 sm:flex">
          <Link href={`/${locale}/rutas-magicas/lago-atitlan`} className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary hover:underline">
            {en ? 'Explore town guides' : 'Explorar guías de pueblos'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          <Link href={`/${locale}/shuttles`} className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <Bus aria-hidden="true" className="h-4 w-4" />{en ? 'Shuttles around Atitlán' : 'Shuttles en Atitlán'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          </div>
        </header>

        <section aria-label={t('titleTop')} className="overflow-clip rounded-[18px] sm:rounded-[24px] border border-border/80 bg-card shadow-[0_20px_65px_-42px_rgba(0,0,0,.5)]" data-map-panoramic={panoramic ? "true" : "false"}>
          <div className="flex flex-col gap-2 border-b border-border/70 p-2.5 sm:gap-3 sm:p-4 lg:flex-row lg:items-center">
            <MapSearch searchQuery={searchQuery} onSearchChange={setSearchQuery} />
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-1.5 sm:flex sm:flex-wrap sm:gap-2 lg:ml-auto">
              <div className="relative min-w-0 flex-1 lg:flex-none">
                <label className="sr-only" htmlFor="map-town">{en ? 'Town' : 'Pueblo'}</label>
                <select id="map-town" value={selectedSlug} onChange={e => changeTown(e.target.value)}
                  className="min-h-[44px] w-full appearance-none rounded-xl border border-border bg-background/70 py-2 pl-3 pr-9 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:min-w-[180px] lg:text-sm">
                  <option value="">{en ? 'Entire lake' : 'Todo el lago'}</option>
                  {[...new Set([...towns, ...(selectedSlug ? [selectedSlug] : [])])].map(slug => <option key={slug} value={slug}>{townLabel(slug)}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              <div role="status" className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border/70 px-2 text-xs font-medium text-muted-foreground sm:justify-start sm:gap-2 sm:px-3 sm:text-sm">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                {unavailable ? (en ? 'Unavailable' : 'No disponible') : `${visibleCount} / ${totalCount} ${t('stats.places')}`}
              </div>
              <button type="button" aria-label={en ? 'Panoramic map' : 'Mapa panorámico'} aria-pressed={panoramic} aria-controls="map-viewport map-directory" onClick={() => setPanoramic(value => !value)} title={en ? 'Panoramic map' : 'Mapa panorámico'} className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${panoramic ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border bg-background/70 text-foreground hover:bg-muted'}`}>
                {panoramic ? <Minimize2 aria-hidden="true" className="h-4 w-4" /> : <Maximize2 aria-hidden="true" className="h-4 w-4" />}
                <span>{panoramic ? (en ? 'Standard view' : 'Vista estándar') : (en ? 'Panoramic' : 'Panorámica')}</span>
              </button>
              {visibleCount > 0 && <a href="#map-directory" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-background/70 px-2 text-sm font-medium text-primary hover:underline lg:hidden"><ListFilter className="h-4 w-4" aria-hidden="true"/>{en ? 'List' : 'Listado'}</a>}
            </div>
          </div>
          {(ghostCount > 0 || modes.ghost) && <div className={`flex items-start gap-2 border-b px-3 py-2 text-xs leading-relaxed sm:px-4 sm:py-3 sm:text-sm ${modes.ghost ? 'border-purple-500/30 bg-purple-500/10 text-purple-800 dark:text-purple-200' : 'border-border/70 text-muted-foreground'}`}>
            <Ghost className="mt-0.5 h-4 w-4 shrink-0 text-purple-500" aria-hidden="true" />
            <p role="status" className="flex-1">{modes.ghost
              ? (ghostCount === 0 ? (en ? 'No hidden places listed in this town yet.' : 'Aún no hay rincones registrados en este pueblo.')
                : (en ? 'Purple pins are exploration references, not confirmed access routes.' : 'Los puntos morados son referencias, no rutas de acceso confirmadas.'))
              : (en ? `${ghostCount} hidden places to discover.` : `${ghostCount} rincones por descubrir.`)}</p>
            <button type="button" onClick={() => toggleMode('ghost')} aria-pressed={modes.ghost} className="min-h-11 -my-2 shrink-0 rounded-lg px-2 font-semibold text-purple-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:text-purple-200 sm:-my-3">{modes.ghost ? (en ? 'Hide' : 'Ocultar') : (en ? 'Discover' : 'Descubrir')}</button>
          </div>}
          {selectedTown && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-primary/5 px-4 py-2 sm:px-5">
            <div className="min-w-0"><p className="text-sm font-semibold">{selectedTown}</p>{routeTitle && <p className="text-xs text-muted-foreground">{en ? 'Walking route' : routeTitle}</p>}</div>
            <div className="flex flex-wrap items-center gap-3">{microRoute && <button type="button" onClick={() => changeTown(selectedSlug)} className="min-h-11 text-sm text-muted-foreground hover:text-primary">{en ? 'All town places' : 'Todos los lugares del pueblo'}</button>}<Link href={`/${locale}/rutas-magicas/lago-atitlan/${selectedSlug}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              {en ? 'Town and experiences' : 'Pueblo y experiencias'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link></div>
          </div>}
          {catalog.status === 'unavailable' && catalog.points.length > 0 && <p role="status" className="border-b border-border/70 px-4 py-2 text-xs text-muted-foreground">{en ? 'Showing available reference locations; the live catalog is temporarily unavailable.' : 'Mostrando ubicaciones de referencia; el catálogo en vivo no está disponible temporalmente.'}</p>}
          <div className={`grid min-w-0 ${panoramic ? "grid-cols-1" : "lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]"}`}>
            <div className="relative min-w-0">
              <MapClient points={searchPoints} hideAtmosphere explorer panoramic={panoramic} selectedPointId={visibleSelection} focusRequest={visibleSelection ? focusRequest : null}
                onSelectPoint={selectPoint} modes={modes} onToggleMode={toggleMode} />
            </div>
            <MapDirectory points={points} panoramic={panoramic} selectedTown={selectedSlug} selectedPointId={visibleSelection} onSelectPoint={focusPoint}
              emptyMessage={unavailable ? (en ? 'The catalog is temporarily unavailable.' : 'El catálogo no está disponible temporalmente.') : totalCount === 0 ? (en ? 'No locations published for this town yet.' : 'Aún no hay lugares publicados para este pueblo.') : (en ? 'No places match your current filters.' : 'Ningún lugar coincide con tus filtros.')} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            <span>{en ? 'Locations are references. Check dock access and ATM availability before traveling.' : 'Ubicaciones de referencia. Confirma el acceso a los muelles y la disponibilidad de los cajeros antes de desplazarte.'} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">© OpenStreetMap contributors</a>.</span>
            <Link href={`/${locale}/contacto`} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary hover:underline">
              {en ? 'Suggest a correction' : 'Sugerir una corrección'}<ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden">
          <Link href={`/${locale}/rutas-magicas/lago-atitlan`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-2 text-center text-xs font-medium text-primary hover:underline"><Compass aria-hidden="true" className="h-4 w-4 shrink-0" />{en ? 'Town guides' : 'Guías de pueblos'}</Link>
          <Link href={`/${locale}/shuttles`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-2 text-center text-xs font-medium text-primary hover:underline"><Bus aria-hidden="true" className="h-4 w-4 shrink-0" />{en ? 'Shuttles' : 'Shuttles'}</Link>
        </div>
      </div>
    </div>
  );
}
