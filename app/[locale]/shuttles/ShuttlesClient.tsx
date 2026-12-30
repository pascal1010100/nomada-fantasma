'use client';

import { useRef, useState } from 'react';
import type { ShuttleRoute } from '@/types/shuttle';
import ShuttleCard from './components/ShuttleCard';
import ShuttleBookingModal from './components/ShuttleBookingModal';
import { ArrowRight, Bus, Search, MapPin, Route, X, SlidersHorizontal } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { lakeDirection, type LakeDirection } from './lib/lake-directions';
import { prioritizeShuttles } from './lib/shuttle-priority';

type ShuttlesClientProps = {
    initialShuttles: ShuttleRoute[];
};

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const controlClass = 'min-h-[52px] w-full rounded-xl border border-border bg-background px-3.5 text-base sm:text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const primaryClass = 'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#a9eaf0] bg-[#97e5ec] px-6 text-sm font-semibold text-[#080f13] hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';

export default function ShuttlesClient({ initialShuttles }: ShuttlesClientProps) {
    const t = useTranslations('Shuttles');
    const locale = useLocale();
    const isEnglish = locale.startsWith('en');
    const [direction, setDirection] = useState<LakeDirection>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [selectedOrigin, setSelectedOrigin] = useState('');
    const [selectedDestination, setSelectedDestination] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedShuttle, setSelectedShuttle] = useState<ShuttleRoute | null>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const prioritized = prioritizeShuttles(initialShuttles);
    const directionalShuttles = direction === 'all' ? prioritized : prioritized.filter(shuttle => lakeDirection(shuttle) === direction);
    const origins = Array.from(new Set(directionalShuttles.map(s => s.origin))).sort((a, b) => a.localeCompare(b, locale));
    const destinations = Array.from(new Set(directionalShuttles.filter(s => !selectedOrigin || s.origin === selectedOrigin).map(s => s.destination))).sort((a, b) => a.localeCompare(b, locale));
    const query = normalize(searchTerm);
    const filteredShuttles = directionalShuttles.filter(shuttle =>
        (!query || normalize(shuttle.origin + ' ' + shuttle.destination).includes(query)) &&
        (!selectedOrigin || shuttle.origin === selectedOrigin) &&
        (!selectedDestination || shuttle.destination === selectedDestination)
    );
    const hasFilters = Boolean(direction !== 'all' || selectedOrigin || selectedDestination || searchTerm);
    const clearFilters = () => {
        setDirection('all');
        setSelectedOrigin('');
        setSelectedDestination('');
        setSearchTerm('');
    };
    const changeOrigin = (origin: string) => {
        setSelectedOrigin(origin);
        if (selectedDestination && !directionalShuttles.some(s => (!origin || s.origin === origin) && s.destination === selectedDestination)) {
            setSelectedDestination('');
        }
    };
    const handleBook = (shuttle: ShuttleRoute) => {
        setSelectedShuttle(shuttle);
        setIsModalOpen(true);
    };

    return (
        <div className="min-h-screen bg-background pb-16 text-foreground">
            <section aria-labelledby="nf-shuttles-title" className="relative isolate overflow-hidden border-b border-border/60">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_10%,rgba(115,71,174,0.12),transparent_60%),radial-gradient(ellipse_at_85%_45%,rgba(8,145,178,0.09),transparent_50%)]" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-[0.12] [background-image:linear-gradient(hsl(var(--primary)/0.25)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--primary)/0.25)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
                <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-4 sm:px-6 sm:pb-12 lg:px-8">
                    <div className="mx-auto max-w-3xl pb-4 pt-2 text-center sm:pb-12 sm:pt-8">
                        <div className="mb-2 inline-flex sm:mb-5 items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">
                            <Route aria-hidden="true" className="h-4 w-4" />{t('badge')}
                        </div>
                        <h1 id="nf-shuttles-title" className="text-[clamp(2rem,6.5vw,5.75rem)] sm:text-[clamp(2.5rem,6.5vw,5.75rem)] font-semibold leading-[1.04] tracking-[-0.055em]">
                            <span className="block">{t('title')}</span>
                            <span className="block bg-gradient-to-r from-[#7928a1] via-[#6946be] to-[#087c95] bg-clip-text text-transparent dark:from-[#d6a3fa] dark:via-[#b4b3fa] dark:to-[#6ce0ee]">{t('subtitle')}</span>
                        </h1>
                        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:mt-5 sm:text-lg">{t('description')}</p>
                    </div>
                    <div className="mx-auto max-w-5xl rounded-[20px] border border-border/80 bg-card p-3 sm:rounded-[24px] sm:p-5">
                        <div className="flex items-end gap-2">
                            <div className="min-w-0 flex-1">
                                <label htmlFor="nf-shuttle-search" className="mb-2 block text-xs font-medium text-muted-foreground">{isEnglish ? 'Search routes' : 'Buscar trayectos'}</label>
                                <div className="relative">
                                    <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
                                    <input ref={searchRef} id="nf-shuttle-search" type="search" autoComplete="off" placeholder={isEnglish ? 'Search by destination…' : 'Busca por destino…'} value={searchTerm} onChange={event => setSearchTerm(event.target.value)} className={controlClass + ' pl-10 pr-12 [&::-webkit-search-cancel-button]:appearance-none'} />
                                    {searchTerm && <button type="button" aria-label={isEnglish ? 'Clear search' : 'Limpiar búsqueda'} onClick={() => { setSearchTerm(''); searchRef.current?.focus(); }} className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X aria-hidden="true" className="h-4 w-4" /></button>}
                                </div>
                            </div>

                            <button type="button" aria-expanded={filtersOpen} aria-controls="nf-shuttle-filters" onClick={() => setFiltersOpen(open => !open)}
                                className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:hidden">
                                <SlidersHorizontal aria-hidden="true" className="h-4 w-4 text-primary" />{isEnglish ? 'Filters' : 'Filtros'}
                            </button>
                        </div>
                        <div id="nf-shuttle-filters" className={`${filtersOpen ? 'block' : 'hidden'} mt-3 sm:mt-4 sm:block`}>
                        {<div className="mb-3 flex flex-wrap gap-2 sm:mb-4" role="group" aria-label={isEnglish ? 'Direction' : 'Sentido del viaje'}>
                            {([
                                ['all', isEnglish ? 'All routes' : 'Todos'],
                                ['arrival', isEnglish ? 'To Lake Atitlán' : 'Hacia el lago'],
                                ['departure', isEnglish ? 'From Lake Atitlán' : 'Desde el lago'],
                                ['other', isEnglish ? 'Other connections' : 'Otras conexiones']
                            ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={direction === value}
                                onClick={() => { setDirection(value); setSelectedOrigin(''); setSelectedDestination(''); setSearchTerm(''); }}
                                className={'min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ' + (direction === value ? 'border-primary bg-primary/15 text-foreground' : 'border-border bg-background text-muted-foreground')}>
                                {label} ({value === 'all' ? initialShuttles.length : initialShuttles.filter(shuttle => lakeDirection(shuttle) === value).length})
                            </button>)}
                        </div>}
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="min-w-0">
                                <label htmlFor="nf-shuttle-origin" className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MapPin aria-hidden="true" className="h-3.5 w-3.5 text-primary" />{t('card.originLabel')}</label>
                                <select id="nf-shuttle-origin" className={controlClass} value={selectedOrigin} onChange={event => changeOrigin(event.target.value)}>
                                    <option value="">{t('originPlaceholder')}</option>
                                    {origins.map(origin => <option key={origin} value={origin}>{origin}</option>)}
                                </select>
                            </div>
                            <div className="min-w-0">
                                <label htmlFor="nf-shuttle-destination" className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MapPin aria-hidden="true" className="h-3.5 w-3.5 text-primary" />{t('card.destinationLabel')}</label>
                                <select id="nf-shuttle-destination" className={controlClass} value={selectedDestination} onChange={event => setSelectedDestination(event.target.value)}>
                                    <option value="">{t('destinationPlaceholder')}</option>
                                    {destinations.map(destination => <option key={destination} value={destination}>{destination}</option>)}
                                </select>
                            </div>
                        </div>
                        </div>
                    </div>
                </div>
            </section>
            <section aria-labelledby="nf-shuttle-routes" className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 sm:py-14 lg:px-8">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-border/70 pb-3 sm:mb-7 sm:gap-4 sm:pb-5">
                    <div>
                        <h2 id="nf-shuttle-routes" className="text-[clamp(1.8rem,3.5vw,3rem)] font-semibold tracking-[-0.045em]">{t('sectionTitle')}</h2>
                        <p className="mt-2 hidden max-w-xl text-sm leading-relaxed text-muted-foreground sm:block sm:text-base">{t('sectionDesc')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <p role="status" className="text-sm tabular-nums text-muted-foreground">{filteredShuttles.length} {isEnglish ? 'listed routes' : 'rutas publicadas'}</p>
                        {hasFilters && <button type="button" onClick={clearFilters} className="min-h-[44px] rounded-full border border-border bg-card px-4 text-sm font-medium hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{isEnglish ? 'Clear filters' : 'Limpiar filtros'}</button>}
                    </div>
                </div>
                {filteredShuttles.length > 0 ? (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 xl:gap-6">
                        {filteredShuttles.map(shuttle => <ShuttleCard key={shuttle.id} shuttle={shuttle} onBook={handleBook} />)}
                    </div>
                ) : (
                    <div className="rounded-[24px] border border-border/80 bg-card p-7 text-center sm:p-12">
                        <Bus aria-hidden="true" className="mx-auto mb-4 h-7 w-7 text-primary" />
                        <h3 className="text-xl font-semibold tracking-tight">{initialShuttles.length === 0 ? (isEnglish ? 'No routes are currently listed' : 'No hay rutas publicadas por el momento') : (isEnglish ? 'No matching routes' : 'No encontramos trayectos con estos filtros')}</h3>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{initialShuttles.length === 0 ? (isEnglish ? 'You can request a private transfer below.' : 'Puedes consultar por un traslado privado más abajo.') : (isEnglish ? 'Try another origin or destination.' : 'Prueba otro origen o destino.')}</p>
                        {hasFilters && <button type="button" onClick={clearFilters} className="mt-5 min-h-[44px] rounded-full border border-primary/30 bg-primary/5 px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('noRoutesAction')}</button>}
                    </div>
                )}
            </section>
            {<section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                <div className="relative isolate overflow-hidden rounded-[24px] border border-border/80 bg-card p-6 sm:p-10 lg:p-12">
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_0%,rgba(8,145,178,0.12),transparent_55%)]" />
                    <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                        <div className="max-w-2xl">
                            <p className="mb-3 text-xs font-medium uppercase tracking-[0.16em] text-primary">{t('conciergeService')}</p>
                            <h2 className="text-[clamp(1.8rem,3.5vw,3rem)] font-semibold leading-tight tracking-[-0.045em]">{t('privateTransferTitle')}</h2>
                            <p className="mt-3 text-base leading-relaxed text-muted-foreground">{t('privateTransferDesc')}</p>
                        </div>
                        <button type="button" onClick={() => handleBook({
                            id: 'custom-private', origin: '', destination: '', price: 0, schedule: ['Custom'],
                            duration: 'On request', image: '', type: 'private', description: 'Solicitud de traslado privado personalizado.'
                        })} className={primaryClass + ' shrink-0'}>
                            {t('privateTransferBtn')}<ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                        </button>
                    </div>
                </div>
            </section>}
            {<ShuttleBookingModal key={selectedShuttle?.id ?? 'no-route'} isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} shuttle={selectedShuttle} />}
        </div>
    );
}
