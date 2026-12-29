import catalogRules from '@/data/shuttles/catalog-rules.json';
import { getConfiguredShuttleFinalPrice } from '@/app/lib/recurrente-payment';

type Rule = { days: string; minimumPassengers: number };
const rules: Readonly<Record<string, Rule>> = catalogRules;
// Cut over only once all 21 reconciled commercial variants are configured.
export const shuttleReleaseIds = [...Object.keys(rules), 'san-pedro-antigua', 'san-pedro-guatemala', 'san-pedro-flores', 'san-pedro-lanquin-night'];
const heldIds = new Set(['san-pedro-paredon','san-pedro-lanquin-stopover']);
export function isCompleteShuttleCutover(): boolean {
    return shuttleReleaseIds.every(id => getConfiguredShuttleFinalPrice(id) !== null);
}
export function isHeldShuttleRoute(id: string): boolean {
    return heldIds.has(id) && isCompleteShuttleCutover();
}
const heldRoutePages: Readonly<Record<string,{origin:string;destination:string}>> = {
    'san-pedro-la-laguna-to-el-paredon-playa': {origin:'San Pedro La Laguna',destination:'El Paredón (Playa)'},
    'san-pedro-la-laguna-to-lanquin-semuc-champey': {origin:'San Pedro La Laguna',destination:'Lanquín (Semuc Champey)'},
};
// Existing canonical URLs can remain accessible when held options are no longer sold.
export function archivedShuttleRoute(slug: string) {
    return isCompleteShuttleCutover() && Object.hasOwn(heldRoutePages,slug) ? heldRoutePages[slug] : undefined;
}

export function checkCatalogTrip(id: string, date: string, passengers: number): 'date' | 'passengers' | 'unavailable' | null {
    if (id.startsWith('review-') || isHeldShuttleRoute(id)) return 'unavailable';
    const rule = Object.hasOwn(rules, id) ? rules[id] : undefined;
    if (!rule) return id.startsWith('catalog-') ? 'unavailable' : null;
    const parsed = new Date(date + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return 'date';
    const day = parsed.getUTCDay();
    if (rule.days === 'thu-sun' && day !== 4 && day !== 0) return 'date';
    if (rule.days === 'weekdays' && (day === 0 || day === 6)) return 'date';
    if (passengers < rule.minimumPassengers) return 'passengers';
    return null;
}
export function isKnownCatalogRoute(id: string): boolean {
    return !isHeldShuttleRoute(id) && !id.startsWith('review-') && (!id.startsWith('catalog-') || Object.hasOwn(rules, id));
}
