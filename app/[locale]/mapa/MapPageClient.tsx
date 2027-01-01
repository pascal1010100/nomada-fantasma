'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useId } from 'react';
import { Search, MapPin, X, Compass, ArrowUpRight, ChevronDown, ListFilter, Maximize2, Minimize2, Bus, Ghost, Wifi, Map as MapIcon } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useTranslations, useLocale } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMapControls } from './hooks/useMapControls';
import { MapDirectory } from './components/MapDirectory';
import { MapSelection, MapNearbyPlaces } from './components/MapSelection';
import { CategoryFilter } from './components/CategoryFilter';
import MapQuickFilters from './components/MapQuickFilters';
import { MAP_QUICK_FOCUS_EVENT, MAP_GHOST_CLEAR_SELECTION_EVENT } from './lib/mapCategoryState';
import type { CategoryKey } from './constants';
import { filterMapPoints, filterMapVisibility, selectMapPoints, type MapCatalog } from './lib/mapPoints';
import { getCanonicalTownSlug } from '../rutas-magicas/lib/townSlugs';
import { atitlanTowns } from '../rutas-magicas/lago-atitlan/data';
import { getMapTownName, hasMapTownGuide } from './lib/mapTowns';
import { GhostGuidePageRegistration } from '@/app/components/GhostGuideContext';
import type { GhostGuidePageData } from '@/app/lib/ghost-guide';
import { buildMapStructuredData, isFullMapView, serializeMapStructuredData } from './lib/mapSeo';

function MapLoading() {
  const t = useTranslations('Map');
  return <div role="status" className="nf-map-standard-height grid w-full place-items-center bg-muted/40 text-sm text-muted-foreground">{t('locating')}</div>;
}

const MapClient = dynamic(() => import('./MapCanvas'), {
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
  const [mobileView, setMobileView] = useState<'map' | 'places'>('map');
  const [modes, setModes] = useState({ ghost: false, nomad: false });
  const [selection, setSelection] = useState<{ id: string; context: string } | null>(null);
  const selectionOrigin = useRef<HTMLElement | null>(null);
  const [nearby, setNearby] = useState<{ ids: string[]; context: string } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  const { activeCats, allCats, toggleCat, setCats } = useMapControls();
  const tRoutes = useTranslations('Data.routes');
  const tPoints = useTranslations('Data.points');
  const microRoute = searchParams?.get('microRoute') ?? null;
  const routeTown = microRoute ? atitlanTowns.find(town => town.microRoutes.some(route => route.id === microRoute)) : undefined;
  const selectedSlug = routeTown?.slug ?? getCanonicalTownSlug(searchParams?.get('town') ?? '');
  const routeTitle = routeTown?.microRoutes.find(route => route.id === microRoute)?.title;
  const basePoints = useMemo(() => selectMapPoints(catalog.points, selectedSlug, microRoute), [catalog.points, selectedSlug, microRoute]);
  const searchPoints = useMemo(() => filterMapPoints(basePoints, searchQuery), [basePoints, searchQuery]);
  const points = useMemo(() => filterMapVisibility(searchPoints, activeCats, modes.ghost, modes.nomad), [searchPoints, activeCats, modes]);
  const selectionContext = [searchParams.toString(), searchQuery, modes.ghost, modes.nomad].join('|');
  const selectedPoint = selection?.context === selectionContext ? points.find(point => point.id === selection.id) : undefined;
  const visibleSelection = selectedPoint?.id;
  const nearbyPoints = nearby?.context === selectionContext ? points.filter(point => nearby.ids.includes(point.id)) : [];
  // Invalidate selections when navigation or filtering hides the place. The
  // identity is never recovered later just because a filter is reset.
  if (selection && !selectedPoint) {
    setSelection(null);
    setFocusRequest(null);
  }
  if (nearby && nearbyPoints.length < 2) setNearby(null);
  const clearSelection = useCallback((restoreFocus = false) => {
    setSelection(null);
    setNearby(null);
    setFocusRequest(null);
    if (restoreFocus) requestAnimationFrame(() => {
      const previous = selectionOrigin.current;
      if (previous?.isConnected && previous.getClientRects().length) previous.focus({ preventScroll: true });
      else {
        const mapTab = document.querySelector<HTMLElement>('[data-map-view="map"]');
        const map = document.querySelector<HTMLElement>('#map-viewport .leaflet-container');
        (mapTab?.getClientRects().length ? mapTab : map)?.focus({ preventScroll: true });
      }
    });
  }, []);
  useEffect(()=>{const clear=()=>clearSelection();window.addEventListener(MAP_GHOST_CLEAR_SELECTION_EVENT,clear);return()=>window.removeEventListener(MAP_GHOST_CLEAR_SELECTION_EVENT,clear);},[clearSelection]);
  const clearFromMap = useCallback(() => clearSelection(), [clearSelection]);
  useEffect(() => {
    const practicalFocus = () => setModes(previous => previous.nomad ? {ghost:false,nomad:false} : previous);
    window.addEventListener(MAP_QUICK_FOCUS_EVENT, practicalFocus);
    return () => window.removeEventListener(MAP_QUICK_FOCUS_EVENT, practicalFocus);
  }, []);
  const hasNearby = nearbyPoints.length > 1;
  useEffect(() => {
    if (!visibleSelection && !hasNearby) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('#quick-contact-panel, [role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      clearSelection(true);
    };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [visibleSelection, hasNearby, clearSelection]);
  const categoryCounts = useMemo(() => searchPoints.reduce<Partial<Record<CategoryKey, number>>>((counts, point) => {
    if ((!point.isGhost || modes.ghost) && (!modes.nomad || point.category === 'wifi' || point.category === 'cowork')) {
      counts[point.category] = (counts[point.category] ?? 0) + 1;
    }
    return counts;
  }, {}), [searchPoints, modes]);
  const towns = useMemo(() => [...new Set(catalog.points.map(point => point.townSlug).filter((slug): slug is string => Boolean(slug)))].sort(), [catalog.points]);
  const en = locale === 'en';
  const changeTown = (slug: string) => {
    const params = new URLSearchParams(window.location.search);
    params.delete('microRoute');
    params.delete('route');
    if (slug) params.set('town', slug); else params.delete('town');
    setSearchQuery(''); clearSelection();
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  const focusPoint = (id: string) => {
    if (visibleSelection === id) { clearSelection(true); return; }
    selectionOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setNearby(null);
    setSelection({ id, context: selectionContext });
    setFocusRequest({ id });
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setMobileView('map');
      // The originating directory button is hidden on mobile. Move focus to
      // the new, visible selection panel rather than to the hidden list item.
      requestAnimationFrame(() => {
        const panel = document.getElementById('map-selection');
        panel?.focus({ preventScroll: true });
        panel?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      });
    } else requestAnimationFrame(() => document.getElementById('map-selection')?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  };
  const selectPoint = (id: string) => {
    if (visibleSelection === id) { clearSelection(); return; }
    selectionOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setNearby(null);
    setSelection({ id, context: selectionContext });
    setFocusRequest(null);
    if (window.matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => document.getElementById('map-selection')?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  };
  const openNearby = (ids: string[]) => {
    selectionOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelection(null);
    setFocusRequest(null);
    setNearby({ ids, context: selectionContext });
    requestAnimationFrame(() => {
      const panel = document.getElementById('map-nearby-places');
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  };
  const changeSearch = (query: string) => {
    clearSelection();
    setSearchQuery(query);
    if (query.trim() && window.matchMedia('(max-width: 1023px)').matches) setMobileView('places');
  };
  const toggleCategory = (category: CategoryKey) => {
    clearSelection();
    toggleCat(category);
  };
  const toggleMode = (mode: 'ghost' | 'nomad') => {
    clearSelection();
    if (mode === 'ghost' && !modes.ghost && !activeCats.has('landmark')) toggleCat('landmark');
    if (mode === 'nomad' && !modes.nomad && !activeCats.has('wifi') && !activeCats.has('cowork')) {
      setCats(new Set([...activeCats, 'wifi', 'cowork']));
    }
    setModes(prev => mode === 'ghost'
      ? { ghost: !prev.ghost, nomad: false }
      : { ghost: false, nomad: !prev.nomad });
  };
  const totalCount = basePoints.filter(point => !point.isGhost || modes.ghost).length;
  const ghostCount = basePoints.filter(point => point.isGhost).length;
  const visibleCount = points.length;
  const unavailable = catalog.status === 'unavailable' && totalCount === 0;
  const selectedTown = selectedSlug && tRoutes.has(`${selectedSlug}.title`) ? tRoutes(`${selectedSlug}.title`) : getMapTownName(selectedSlug);
  const ghostMapFocus=allCats?'all':activeCats.has('salud')?'health':activeCats.has('banco')&&activeCats.has('puerto')?'both':activeCats.has('banco')?'banks':activeCats.has('puerto')?'docks':'other';
  const selectedName=selectedPoint?(tPoints.has(selectedPoint.id+'.name')?tPoints(selectedPoint.id+'.name'):en?selectedPoint.nameEn||selectedPoint.name:selectedPoint.name):undefined;
  const mapGuideData=useMemo<GhostGuidePageData>(()=>({kind:'map',pathname,name:selectedTown??tRoutes('lago-atitlan.title'),visiblePlaces:visibleCount,focus:ghostMapFocus,selectedName,nearbyCount:hasNearby?nearbyPoints.length:undefined}),[pathname,selectedTown,tRoutes,visibleCount,ghostMapFocus,selectedName,hasNearby,nearbyPoints.length]);
  const townLabel = (slug: string) => tRoutes.has(`${slug}.title`) ? tRoutes(`${slug}.title`) : getMapTownName(slug) ?? slug.replaceAll('-', ' ');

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

  // The client component is still server-rendered. Keep full-directory
  // JSON-LD aligned with the filter URL after native history updates too.
  const indexableDirectory = isFullMapView(Object.fromEntries(searchParams.entries())) && catalog.points.some(point => !point.isGhost);
  return (
    <div className="relative isolate min-h-screen bg-background text-foreground">
      <GhostGuidePageRegistration data={mapGuideData} />
      {indexableDirectory && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeMapStructuredData(buildMapStructuredData(catalog.points, locale)) }} />}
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
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:mt-2 sm:text-base">{en ? 'Boat docks, ATMs, healthcare and useful places in the towns around Lake Atitlán.' : 'Muelles, cajeros, centros de salud y lugares útiles de los pueblos del Lago de Atitlán.'}</p>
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
            <MapSearch searchQuery={searchQuery} onSearchChange={changeSearch} />
            <div className="flex items-center gap-2 sm:flex-wrap lg:ml-auto">
              <div className="relative min-w-0 flex-1 lg:flex-none">
                <label className="sr-only" htmlFor="map-town">{en ? 'Town' : 'Pueblo'}</label>
                <select id="map-town" value={selectedSlug} onChange={e => changeTown(e.target.value)}
                  className="min-h-[44px] w-full appearance-none rounded-xl border border-border bg-background/70 py-2 pl-3 pr-9 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:min-w-[180px] lg:text-sm">
                  <option value="">{en ? 'Entire lake' : 'Todo el lago'}</option>
                  {[...new Set([...towns, ...(selectedSlug ? [selectedSlug] : [])])].map(slug => <option key={slug} value={slug}>{townLabel(slug)}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              <div role="status" className="hidden min-h-11 shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground lg:flex">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                {unavailable ? (en ? 'Unavailable' : 'No disponible') : `${visibleCount} / ${totalCount} ${t('stats.places')}`}
              </div>
              <button type="button" aria-label={en ? 'Panoramic map' : 'Mapa panorámico'} aria-pressed={panoramic} aria-controls="map-viewport map-directory" onClick={() => { setMobileView('map'); setPanoramic(value => !value); }} title={en ? 'Panoramic map' : 'Mapa panorámico'} className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${panoramic ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border bg-background/70 text-foreground hover:bg-muted'}`}>
                {panoramic ? <Minimize2 aria-hidden="true" className="h-4 w-4" /> : <Maximize2 aria-hidden="true" className="h-4 w-4" />}
                <span className="hidden sm:inline">{panoramic ? (en ? 'Standard view' : 'Vista estándar') : (en ? 'Panoramic' : 'Panorámica')}</span>
              </button>

            </div>
          </div>
          <CategoryFilter toolbar activeCats={activeCats} onToggleCategory={toggleCategory} categoryCounts={categoryCounts}
            availableCategories={modes.nomad ? ['wifi', 'cowork'] : undefined}
            leading={<div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <button type="button" data-explore-mode="ghost" onClick={() => toggleMode('ghost')} aria-label={t('controls.ghostMode')} aria-pressed={modes.ghost} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${modes.ghost ? 'border-purple-500/40 bg-purple-500/10 text-purple-800 dark:text-purple-200' : 'border-transparent text-muted-foreground hover:bg-muted'}`}>
                <Ghost className="h-4 w-4 shrink-0" aria-hidden="true"/>{en ? 'Ghost' : 'Fantasma'}{ghostCount > 0 && <span className="rounded-full bg-muted px-1.5 py-0.5 tabular-nums text-[10px]">{ghostCount}</span>}
              </button>
              <button type="button" data-explore-mode="nomad" onClick={() => toggleMode('nomad')} aria-label={t('controls.nomadMode')} aria-pressed={modes.nomad} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${modes.nomad ? 'border-primary/50 bg-primary/10 text-primary' : 'border-transparent text-muted-foreground hover:bg-muted'}`}>
                <Wifi className="h-4 w-4 shrink-0" aria-hidden="true"/>{en ? 'Nomad' : 'Nómada'}
              </button>
            </div>}
            trailing={(modes.ghost || modes.nomad) && <p className="px-1 text-xs text-muted-foreground" role="status">{modes.ghost
              ? (ghostCount === 0 ? (en ? 'No hidden places here yet' : 'Sin rincones en este pueblo') : (en ? 'References, not access routes' : 'Referencias, no rutas validadas'))
              : (modes.nomad ? (en ? 'Wi-Fi & coworking' : 'Wi-Fi y coworking') : '')}</p>} />
          <MapQuickFilters surface="map" />
          <div className="sticky top-[var(--nf-page-top)] z-20 border-b border-border/60 bg-card px-2.5 py-2 lg:hidden">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-muted/70 p-1">
              <button type="button" data-map-view="map" aria-label={en ? 'Show map' : 'Ver mapa'} aria-pressed={mobileView === 'map'} aria-controls="map-panel" onClick={() => setMobileView('map')} className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${mobileView === 'map' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}>
                <MapIcon className="h-4 w-4" aria-hidden="true"/>{en ? 'Map' : 'Mapa'}
              </button>
              <button type="button" data-map-view="places" aria-label={en ? 'Show places' : 'Ver lugares'} aria-pressed={mobileView === 'places'} aria-controls="map-list-panel" onClick={() => setMobileView('places')} className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${mobileView === 'places' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}>
                <ListFilter className="h-4 w-4" aria-hidden="true"/>{en ? 'Places' : 'Lugares'}<span className="text-xs tabular-nums">{visibleCount}</span>
              </button>
            </div>
          </div>
          {selectedTown && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-primary/5 px-4 py-2 sm:px-5">
            <div className="min-w-0"><p className="text-sm font-semibold">{selectedTown}</p>{routeTitle && <p className="text-xs text-muted-foreground">{en ? 'Walking route' : routeTitle}</p>}</div>
            <div className="flex flex-wrap items-center gap-3">{microRoute && <button type="button" onClick={() => changeTown(selectedSlug)} className="min-h-11 text-sm text-muted-foreground hover:text-primary">{en ? 'All town places' : 'Todos los lugares del pueblo'}</button>}{hasMapTownGuide(selectedSlug) && <Link href={`/${locale}/rutas-magicas/lago-atitlan/${selectedSlug}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              {en ? 'Town and experiences' : 'Pueblo y experiencias'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>}</div>
          </div>}
          {catalog.status === 'unavailable' && catalog.points.length > 0 && <p role="status" className="border-b border-border/70 px-4 py-2 text-xs text-muted-foreground">{en ? 'Showing available reference locations; the live catalog is temporarily unavailable.' : 'Mostrando ubicaciones de referencia; el catálogo en vivo no está disponible temporalmente.'}</p>}
          {selectedPoint && <MapSelection point={selectedPoint} onClear={() => clearSelection(true)} />}
          {hasNearby && <MapNearbyPlaces points={nearbyPoints} onSelect={focusPoint} onClear={() => clearSelection(true)} />}
          <div className={`grid min-w-0 ${panoramic ? "grid-cols-1" : "lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]"}`}>
            <div id="map-panel" className={`relative min-w-0 ${mobileView === 'places' ? 'hidden lg:block' : ''}`}>
              <MapClient points={points} fitPoints={basePoints} fitKey={`${selectedSlug}|${microRoute ?? ""}`} hideAtmosphere hideFilters explorer panoramic={panoramic} selectedPointId={visibleSelection} focusRequest={visibleSelection ? focusRequest : null}
                onSelectPoint={selectPoint} onClearSelection={clearFromMap} onNearbyPoints={openNearby} modes={modes} onToggleMode={toggleMode} />
              <p className="border-t border-border/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">{en ? 'Points close together? Zoom in or select the exact place from the list.' : '¿Puntos muy juntos? Acerca el mapa o elige el lugar en la lista.'} <button type="button" aria-label={en ? 'Open places list' : 'Abrir listado de lugares'} className="font-semibold text-foreground underline underline-offset-2 lg:hidden" onClick={() => setMobileView('places')}>{en ? 'View places' : 'Ver lugares'}</button></p>
            </div>
            <div id="map-list-panel" className={`min-w-0 ${mobileView === 'map' ? 'hidden lg:block' : ''}`}>
              <MapDirectory points={points} panoramic={panoramic} selectedTown={selectedSlug} selectedPointId={visibleSelection} onSelectPoint={focusPoint}
                emptyMessage={unavailable ? (en ? 'The catalog is temporarily unavailable.' : 'El catálogo no está disponible temporalmente.') : totalCount === 0 ? (en ? 'No locations published for this town yet.' : 'Aún no hay lugares publicados para este pueblo.') : (en ? 'No places match your current filters.' : 'Ningún lugar coincide con tus filtros.')} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            <span>{en ? 'Locations are references. Check dock access, ATM availability and medical services before traveling.' : 'Ubicaciones de referencia. Confirma el acceso a muelles, la disponibilidad de cajeros y los servicios de salud antes de desplazarte.'} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">© OpenStreetMap contributors</a>.</span>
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
