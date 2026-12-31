import Link from 'next/link';
import { Info, MapPin, ArrowUpRight, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { Point } from '../points';
import { CATEGORIES } from '../constants';
import { hasMapTownGuide, getMapTownName } from '../lib/mapTowns';
import { mapNavigationUrl } from '../lib/mapSeo';

/** The selected place's details are deliberately outside the Leaflet viewport,
 * so map tools can never obscure the dismiss action or the location links. */
export function MapSelection({ point, onClear }: { point: Point; onClear: () => void }) {
    const locale = useLocale();
    const t = useTranslations('Map');
    const tm = useTranslations('Data.points');
    const tr = useTranslations('Routes');
    const en = locale === 'en';
    const translationKey = `${point.id}.name`;
    const name = tm.has(translationKey) ? tm(translationKey) : en ? point.nameEn || point.name : point.name;
    const category = CATEGORIES.find(c => c.key === point.category);
    const ColorIcon = category?.icon ?? MapPin;
    const town = point.townSlug ? getMapTownName(point.townSlug) : null;
    const label = en ? 'Selected place' : 'Lugar seleccionado';
    const actionClass = "inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border/80 bg-card px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none";
    return (
        <section id="map-selection" data-selected-place={point.id} tabIndex={-1} aria-labelledby="map-selection-name"
            className="relative scroll-mt-[var(--nf-page-top-loose)] border-b border-border/70 bg-gradient-to-br from-primary/[0.07] via-card to-card px-3 py-2.5 outline-none sm:px-5">
            <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
                <span aria-hidden="true" className="mt-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border bg-card" style={{ color: point.isGhost ? '#A855F7' : category?.color }}><ColorIcon className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1" aria-live="polite">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">{label}</p>
                    <h2 id="map-selection-name" className="break-words text-[15px] font-semibold leading-snug tracking-tight text-foreground sm:text-lg">{name}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t(`categories.${point.category}`)}{town ? ` · ${town}` : ''}</p>
                </div>
                <button type="button" aria-label={en ? 'Clear selected place' : 'Quitar selección'} onClick={onClear} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border/80 bg-card text-foreground hover:border-primary/50 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            {point.isGhost && <p className="mt-2 text-xs font-semibold text-purple-800 dark:text-purple-200">{en ? 'Ghost Mode · Reference' : 'Modo Fantasma · Referencia'}</p>}
            {point.accessNote && <p className="mt-1.5 break-words text-xs leading-relaxed text-muted-foreground">{en ? point.accessNote.en : point.accessNote.es}</p>}
            <div className="mt-2 flex flex-wrap gap-1.5">
                {!point.referenceOnly && <a href={mapNavigationUrl(point)} target="_blank" rel="noopener noreferrer" className={actionClass}><MapPin aria-hidden="true" className="h-4 w-4 text-primary" />{en ? 'Open location' : 'Abrir ubicación'}<ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" /></a>}
                {point.sourceUrl && <a href={point.sourceUrl} target="_blank" rel="noopener noreferrer" className={actionClass}><Info aria-hidden="true" className="h-4 w-4 text-primary" />{en ? 'Source' : 'Fuente'}<ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" /></a>}
                {point.townSlug && hasMapTownGuide(point.townSlug) && <Link href={`/${locale}/rutas-magicas/lago-atitlan/${point.townSlug}`} className={actionClass}>{tr('viewFullGuide')}<ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" /></Link>}
            </div>
        </section>
    );
}

/** Ambiguous hit targets are resolved by an explicit choice of real places. */
export function MapNearbyPlaces({ points, onSelect, onClear }: { points: Point[]; onSelect: (id: string) => void; onClear: () => void }) {
    const locale = useLocale();
    const t = useTranslations('Map');
    const tm = useTranslations('Data.points');
    const en = locale === 'en';
    return (
        <section id="map-nearby-places" tabIndex={-1} aria-labelledby="map-nearby-title"
            className="scroll-mt-[var(--nf-page-top-loose)] border-b border-border/70 bg-card px-3 py-2.5 outline-none sm:px-5">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <h2 id="map-nearby-title" className="text-sm font-semibold text-foreground sm:text-base">{en ? 'Nearby places' : 'Lugares cercanos'}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{en ? 'These pins overlap at this zoom. Choose a place to zoom in.' : 'Estos puntos se superponen a esta escala. Elige uno para acercarte.'}</p>
                </div>
                <button type="button" aria-label={en ? 'Dismiss nearby places' : 'Cerrar lugares cercanos'} onClick={onClear} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border/80 bg-card text-foreground hover:border-primary/50 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <ul className="mt-2 grid max-h-[190px] gap-1.5 overflow-y-auto overscroll-contain sm:grid-cols-2 lg:grid-cols-3">
                {points.map(point => {
                    const color = CATEGORIES.find(c => c.key === point.category)?.color;
                    const key = `${point.id}.name`;
                    const name = tm.has(key) ? tm(key) : en ? point.nameEn || point.name : point.name;
                    return <li key={point.id}><button type="button" onClick={() => onSelect(point.id)} className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-border/80 bg-background/40 px-2.5 py-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary hover:border-primary/50">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: point.isGhost ? '#A855F7' : color }} aria-hidden="true" />
                        <span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium text-foreground">{name}</span><span className="block text-xs text-muted-foreground">{t(`categories.${point.category}`)}{point.townSlug && getMapTownName(point.townSlug) ? ` · ${getMapTownName(point.townSlug)}` : ''}</span></span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    </button></li>;
                })}
            </ul>
        </section>
    );
}
