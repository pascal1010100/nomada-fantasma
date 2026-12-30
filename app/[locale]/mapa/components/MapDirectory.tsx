import Link from 'next/link';
import { MapPin, ArrowUpRight, MapPinned, Info, Map as MapIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { CATEGORIES } from '../constants';
import type { Point } from '../points';
import { groupMapPoints } from '../lib/mapPoints';
import { atitlanTowns } from '../../rutas-magicas/lago-atitlan/data';
import { mapNavigationUrl } from '../lib/mapSeo';

export function MapDirectory({ points, panoramic = false, selectedTown, selectedPointId, onSelectPoint, emptyMessage }: { points: Point[]; panoramic?: boolean; selectedTown: string; selectedPointId?: string; onSelectPoint?: (id: string) => void; emptyMessage?: string }) {
    const locale = useLocale();
    const t = useTranslations('Map');
    const tRoutes = useTranslations('Data.routes');
    const en = locale === 'en';

    const groups = groupMapPoints(points);
    return (
        <section id="map-directory" aria-labelledby="map-directory-title" className={`min-w-0 scroll-mt-24 border-t border-border/70 bg-background/30 ${panoramic ? "" : "nf-map-directory-standard lg:overflow-y-auto lg:overscroll-contain lg:border-l lg:border-t-0"}`}>
            <div className="sticky top-[var(--nf-page-top)] z-10 flex items-center gap-2 border-b border-border/70 bg-card px-3 py-2 lg:top-0 lg:px-4 lg:py-4">
                <MapPinned aria-hidden="true" className="h-5 w-5 text-primary" />
                <h2 id="map-directory-title" className="text-base font-semibold tracking-tight">{en ? 'Places on the map' : 'Lugares en el mapa'}</h2>
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">{points.length}</span>
                <a href="#map-viewport" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-2 text-xs font-medium text-primary hover:underline lg:hidden"><MapIcon aria-hidden="true" className="h-4 w-4" />{en ? 'Map' : 'Mapa'}</a>
            </div>
            {!points.length && <p className="p-5 text-sm leading-relaxed text-muted-foreground">{emptyMessage}</p>}
            <div className={panoramic ? "lg:grid lg:grid-cols-2 lg:divide-x lg:divide-border/70" : undefined}>
            {Array.from(groups, ([slug, categories]) => {
                const title = slug && tRoutes.has(`${slug}.title`)
                    ? tRoutes(`${slug}.title`)
                    : atitlanTowns.find(town => town.slug === slug)?.title
                        ?? (slug ? slug.replace(/-/g, ' ') : (en ? 'Other places' : 'Otros lugares'));
                const label = slug && slug !== selectedTown
                    ? (en ? `View map of ${title}` : `Ver mapa de ${title}`) : null;
                return (
                    <div key={slug || 'other'} className="border-b border-border/70 px-3 py-3 sm:px-4 sm:py-4">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 sm:mb-3 sm:gap-2">
                            <h3 className="flex items-center gap-2 text-sm font-semibold"><MapPin aria-hidden="true" className="h-4 w-4 text-primary" />{title}</h3>
                            <div className="flex flex-wrap items-center gap-x-3">
                            {label && <Link href={`/${locale}/mapa?town=${encodeURIComponent(slug)}`}
                                aria-label={label} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline sm:gap-2 sm:text-sm">
                                <span className="sm:hidden">{en ? 'View map' : 'Ver mapa'}</span><span className="hidden sm:inline">{label}</span><ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                            </Link>}
                            {(tRoutes.has(`${slug}.title`) || atitlanTowns.some(town => town.slug === slug)) && <Link href={`/${locale}/rutas-magicas/lago-atitlan/${slug}`}
                                aria-label={en ? `Guide to ${title}` : `Guía de ${title}`} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline">
                                <span className="sm:hidden">{en ? 'Guide' : 'Guía'}</span><span className="hidden sm:inline">{en ? `Guide to ${title}` : `Guía de ${title}`}</span><ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                            </Link>}
                            </div>
                        </div>
                        <div className="space-y-2 sm:space-y-4">
                            {CATEGORIES.map(({ key, icon: Icon, color }) => {
                                const entries = categories.get(key);
                                if (!entries?.length) return null;
                                return (
                                    <div key={key} className="min-w-0">
                                        <h4 className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                                            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color }} />
                                            {t(`categories.${key}`)}
                                        </h4>
                                        <ul className="space-y-1 text-sm leading-relaxed">
                                            {entries.map(point => <li key={point.id} data-ghost-point={point.isGhost ? "true" : undefined} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 break-words rounded-xl border border-border/40 bg-card/30 sm:block sm:border-transparent sm:bg-transparent">{onSelectPoint ? <button type="button" aria-pressed={selectedPointId === point.id} onClick={() => onSelectPoint(point.id)} className={`flex min-h-11 min-w-0 w-full items-center gap-1.5 rounded-xl border px-2 py-2 text-left sm:gap-2 sm:px-3 font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none ${selectedPointId === point.id ? "border-primary/50 bg-primary/10 text-foreground" : "border-transparent hover:border-border hover:bg-card text-muted-foreground hover:text-foreground"}`}><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: point.isGhost ? "#A855F7" : color }} aria-hidden="true" /><span className="min-w-0 flex-1">{en ? point.nameEn || point.name : point.name}</span><ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /></button> : en ? point.nameEn || point.name : point.name}
                                            {point.isGhost && <div className="col-span-2 order-3 mx-2 mb-2 rounded-lg border border-purple-500/30 sm:mx-3 bg-purple-500/10 p-2 text-xs leading-relaxed text-purple-900 dark:text-purple-100">
                                                <p className="font-semibold">{en ? 'Ghost Mode · Reference' : 'Modo Fantasma · Referencia'}</p>
                                                {point.accessNote && <p className="mt-1">{en ? point.accessNote.en : point.accessNote.es}</p>}
                                            </div>}
                                            <div className="col-start-2 row-start-1 flex flex-wrap gap-x-0 text-xs text-muted-foreground sm:gap-x-4 sm:pl-3">
                                                {!point.referenceOnly && <a href={mapNavigationUrl(point)} target="_blank" rel="noopener noreferrer" aria-label={en ? `Directions to ${point.nameEn || point.name}` : `Cómo llegar a ${point.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg font-medium hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:justify-start" title={en ? "Directions" : "Cómo llegar"}><MapPin aria-hidden="true" className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">{en ? 'Directions' : 'Cómo llegar'}</span><ArrowUpRight aria-hidden="true" className="hidden h-3 w-3 sm:block" /></a>}
                                                {point.sourceUrl && <a href={point.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={en ? `Source for ${point.nameEn || point.name}` : `Fuente de ${point.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg font-medium hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:justify-start" title={en ? "Source" : "Fuente"}><Info aria-hidden="true" className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">{en ? 'Source' : 'Fuente'}</span><ArrowUpRight aria-hidden="true" className="hidden h-3 w-3 sm:block" /></a>}
                                            </div>
                                            </li>)}
                                        </ul>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
            </div>
        </section>
    );
}
