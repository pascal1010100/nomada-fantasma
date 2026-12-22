import type { ShuttleRoute } from '@/types/shuttle';
function slugify(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
// A shared slug in both languages preserves the URL when switching languages.
export function shuttleRouteSlug(route: Pick<ShuttleRoute, 'origin' | 'destination'>): string {
    return `${slugify(route.origin)}-to-${slugify(route.destination)}`;
}
export function groupShuttleRoutes(routes: ShuttleRoute[]): Map<string, ShuttleRoute[]> {
    const groups = new Map<string, ShuttleRoute[]>();
    for (const route of routes) {
        if (!slugify(route.origin) || !slugify(route.destination)) continue;
        const slug = shuttleRouteSlug(route);
        const group = groups.get(slug);
        if (group) group.push(route);
        else groups.set(slug, [route]);
    }
    return groups;
}
export function localizeShuttlePlace(place: string, locale: string): string {
    if (locale !== 'en') return place;
    return place.replace(/^Ciudad de Guatemala\s*\/\s*Aeropuerto$/i, 'Guatemala City / Airport')
        .replace(/\(Playa\)/gi, '(Beach)').replace(/\(Mercado\)/gi, '(Market)');
}
