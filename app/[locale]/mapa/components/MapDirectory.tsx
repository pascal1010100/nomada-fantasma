import Link from 'next/link';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { CATEGORIES } from '../constants';
import type { Point } from '../points';
import { groupMapPoints } from '../lib/mapPoints';
import { atitlanTowns } from '../../rutas-magicas/lago-atitlan/data';

export function MapDirectory({ points, selectedTown }: { points: Point[]; selectedTown: string }) {
    const locale = useLocale();
    const t = useTranslations('Map');
    const tRoutes = useTranslations('Data.routes');
    const en = locale === 'en';
    if (!points.length) return null;

    const groups = groupMapPoints(points);
    return (
        <section id="map-directory" aria-labelledby="map-directory-title" className="mt-8 scroll-mt-24 space-y-5">
            <h2 id="map-directory-title" className="text-[clamp(1.6rem,3vw,2.5rem)] font-semibold tracking-[-0.035em]">
                {en ? 'Places on the map' : 'Lugares en el mapa'}
            </h2>
            {Array.from(groups, ([slug, categories]) => {
                const title = slug && tRoutes.has(`${slug}.title`)
                    ? tRoutes(`${slug}.title`)
                    : atitlanTowns.find(town => town.slug === slug)?.title
                        ?? (slug ? slug.replace(/-/g, ' ') : (en ? 'Other places' : 'Otros lugares'));
                const label = slug && slug !== selectedTown
                    ? (en ? `View map of ${title}` : `Ver mapa de ${title}`) : null;
                return (
                    <div key={slug || 'other'} className="rounded-[24px] border border-border/80 bg-card/70 p-5 sm:p-6">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
                            <h3 className="flex items-center gap-2 text-lg font-semibold"><MapPin aria-hidden="true" className="h-4 w-4 text-primary" />{title}</h3>
                            {label && <Link href={`/${locale}/mapa?town=${encodeURIComponent(slug)}`}
                                className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
                                {label}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                            </Link>}
                        </div>
                        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                            {CATEGORIES.map(({ key, icon: Icon, color }) => {
                                const entries = categories.get(key);
                                if (!entries?.length) return null;
                                return (
                                    <div key={key} className="min-w-0">
                                        <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                                            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color }} />
                                            {t(`categories.${key}`)}
                                        </h4>
                                        <ul className="space-y-1.5 border-l border-border/80 pl-3 text-sm leading-relaxed text-muted-foreground">
                                            {entries.map(point => <li key={point.id} className="break-words">{point.name}</li>)}
                                        </ul>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </section>
    );
}
